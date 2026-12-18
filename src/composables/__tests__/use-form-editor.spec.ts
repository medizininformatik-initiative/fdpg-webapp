import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import { FormEditorSaveError, SAVE_DELAY_MS, useFormEditor } from '@/composables/use-form-editor'
import {
  BasicFieldRequired,
  BasicFieldSwitch,
  FormDefinitionState,
  FormElementType,
  type IFormDefinition,
  type IFormDraftSave,
} from '@/types/form-definition.types'
import { newElement } from '@/utils/form-editor.util'
import { ConfigReleaseKind, ConfigReleaseStatus } from '@/types/config-release.types'
import { AxiosError, AxiosHeaders } from 'axios'

const getMine = vi.fn()
const getBasicFields = vi.fn()
const getDraft = vi.fn()
const getVersion = vi.fn()
const saveDraft = vi.fn()
const getAll = vi.fn()
const getOne = vi.fn()

vi.mock('@/services/data-source-config/data-source-config.service', () => ({
  DataSourceConfigService: vi.fn().mockImplementation(() => ({ getMine })),
}))
vi.mock('@/services/form-definition/form-definition.service', () => ({
  FormDefinitionService: vi.fn().mockImplementation(() => ({ getBasicFields, getDraft, getVersion, saveDraft })),
}))
vi.mock('@/services/config-release/config-release.service', () => ({
  ConfigReleaseService: vi.fn().mockImplementation(() => ({ getAll, getOne })),
}))

const draft = (extra: Partial<IFormDefinition> = {}): IFormDefinition => ({
  _id: 'draft-id',
  dataSourceKey: 'GEMTEX',
  state: FormDefinitionState.Draft,
  basicFields: [{ key: 'typeOfUse', enabled: true, required: true }],
  elements: [],
  variables: {},
  ...extra,
})

/** What the API answers to a save: the body, with ids for what was new. */
const answer = (body: IFormDraftSave, call: number): IFormDefinition =>
  draft({
    basicFields: body.basicFields,
    elements: body.elements.map((element, index) => ({
      ...element,
      fieldId: element.fieldId ?? `new-${call}-${index}`,
      options: element.options?.map((option, optionIndex) => ({
        ...option,
        optionId: option.optionId ?? `opt-${call}-${index}-${optionIndex}`,
      })),
    })),
  })

/** A save the test answers when it chooses. */
const heldSave = () => {
  let release: () => void = () => undefined
  let fail: (error: Error) => void = () => undefined
  saveDraft.mockImplementationOnce(
    (_key: string, body: IFormDraftSave) =>
      new Promise<IFormDefinition>((resolve, reject) => {
        release = () => resolve(answer(body, saveDraft.mock.calls.length))
        fail = reject
      }),
  )
  return { release: () => release(), fail: (error: Error) => fail(error) }
}

const loadedEditor = async () => {
  const editor = useFormEditor()
  await editor.load()
  return editor
}

describe('useFormEditor: the save queue (FDPG-13)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    localStorage.clear()
    getMine.mockResolvedValue([{ key: 'GEMTEX', shortName: 'GeMTeX' }])
    getBasicFields.mockResolvedValue([
      { key: 'typeOfUse', d2: '1.1', page: 5, switch: BasicFieldSwitch.AlwaysOn, required: BasicFieldRequired.Always },
    ])
    getDraft.mockResolvedValue(draft())
    getAll.mockResolvedValue([])
    saveDraft.mockImplementation(async (_key: string, body: IFormDraftSave) =>
      answer(body, saveDraft.mock.calls.length),
    )
  })

  it('saves nothing when nothing changed', async () => {
    const editor = await loadedEditor()
    await editor.flush()
    expect(saveDraft).not.toHaveBeenCalled()
    expect(editor.hasUnsavedChanges.value).toBe(false)
  })

  it('queues a change made while a save runs, and "flush" waits for both saves', async () => {
    const editor = await loadedEditor()
    const first = newElement(FormElementType.ShortText, 5)
    editor.elements.value.push(first)
    await nextTick()
    expect(editor.hasUnsavedChanges.value).toBe(true)

    const held = heldSave()
    const firstFlush = editor.flush()
    await nextTick()
    expect(editor.isSaving.value).toBe(true)

    const second = newElement(FormElementType.Date, 6)
    editor.elements.value.push(second)
    await nextTick()
    let flushed = false
    const secondFlush = editor.flush().then(() => {
      flushed = true
    })
    await nextTick()
    expect(saveDraft).toHaveBeenCalledTimes(1)
    expect(flushed).toBe(false)

    held.release()
    await Promise.all([firstFlush, secondFlush])
    expect(saveDraft).toHaveBeenCalledTimes(2)
    expect(saveDraft.mock.calls[0][1].elements).toHaveLength(1)
    expect(saveDraft.mock.calls[1][1].elements).toHaveLength(2)
    // The second save sends the id the first one gave.
    expect(saveDraft.mock.calls[1][1].elements[0].fieldId).toBe('new-1-0')
    expect(first.fieldId).toBe('new-1-0')
    expect(second.fieldId).toBe('new-2-1')
    expect(editor.hasUnsavedChanges.value).toBe(false)
  })

  it('keeps the change after a failed save and stores it with the next one', async () => {
    const editor = await loadedEditor()
    editor.elements.value.push(newElement(FormElementType.LongText, 7))
    await nextTick()

    const held = heldSave()
    const failing = editor.flush()
    await nextTick()
    held.fail(new Error('down'))
    await expect(failing).rejects.toBeInstanceOf(FormEditorSaveError)
    expect(editor.saveFailed.value).toBe(true)
    expect(editor.isDirty.value).toBe(true)
    expect(editor.hasUnsavedChanges.value).toBe(true)

    await editor.flush()
    expect(saveDraft).toHaveBeenCalledTimes(2)
    expect(saveDraft.mock.calls[1][1].elements).toHaveLength(1)
    expect(editor.saveFailed.value).toBe(false)
    expect(editor.hasUnsavedChanges.value).toBe(false)
  })

  it('keeps the autosave going after an answer it cannot take the ids from', async () => {
    const editor = await loadedEditor()
    editor.elements.value.push(newElement(FormElementType.ShortText, 5))
    await nextTick()
    saveDraft.mockResolvedValueOnce({ ...draft(), elements: undefined })
    await expect(editor.flush()).rejects.toBeInstanceOf(FormEditorSaveError)
    expect(editor.saveFailed.value).toBe(true)

    // The next edit starts the autosave on its own, without "Check" or leaving the page.
    editor.elements.value.push(newElement(FormElementType.Date, 6))
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, SAVE_DELAY_MS + 100))
    await flushPromises()
    expect(saveDraft).toHaveBeenCalledTimes(2)
    expect(saveDraft.mock.calls[1][1].elements).toHaveLength(2)
    expect(editor.saveFailed.value).toBe(false)
  })

  it('takes in the "Type of use" question the API adds to an older draft, without another save', async () => {
    saveDraft.mockImplementationOnce(async (_key: string, body: IFormDraftSave) => {
      const saved = answer(body, 1)
      return {
        ...saved,
        elements: [
          ...saved.elements,
          {
            fieldId: 'f-tou',
            basicField: 'typeOfUse',
            page: 5,
            order: -1,
            type: FormElementType.MultipleChoice,
            label: { de: 'Art der Nutzung', en: 'Type of use' },
            required: true,
            retired: false,
            options: [],
          },
        ],
      }
    })
    const editor = await loadedEditor()
    editor.elements.value.push(newElement(FormElementType.ShortText, 6))
    await nextTick()
    await editor.flush()
    await nextTick()
    expect(editor.elements.value.map((element) => element.fieldId)).toEqual(['f-tou', 'new-1-0'])
    expect(editor.isDirty.value).toBe(false)
    expect(saveDraft).toHaveBeenCalledTimes(1)
  })

  it('does not count the ids of a save as a change', async () => {
    const editor = await loadedEditor()
    editor.elements.value.push(newElement(FormElementType.SingleChoice, 5))
    await nextTick()
    await editor.flush()
    await nextTick()
    expect(editor.elements.value[0].fieldId).toBe('new-1-0')
    expect(editor.isDirty.value).toBe(false)
    expect(editor.hasUnsavedChanges.value).toBe(false)
  })

  // S3: only `/ds/variables` writes the page-3 settings. An editor tab opened before they changed must not send the
  // settings it loaded back with its next autosave.
  it('sends no page-3 settings with an autosave, and shows the ones the API keeps', async () => {
    getDraft.mockResolvedValue(draft({ variables: { freeTextRequired: false } }))
    saveDraft.mockImplementation(async (_key: string, body: IFormDraftSave) => ({
      ...answer(body, saveDraft.mock.calls.length),
      variables: { freeTextRequired: true },
    }))
    const editor = await loadedEditor()
    editor.elements.value.push(newElement(FormElementType.ShortText, 6))
    await nextTick()
    await editor.flush()

    expect(saveDraft).toHaveBeenCalledTimes(1)
    expect('variables' in saveDraft.mock.calls[0][1]).toBe(false)
    expect(editor.draft.value?.variables).toEqual({ freeTextRequired: true })
  })

  it('copies the page-3 settings of the live version into a draft it starts', async () => {
    const notFound = new AxiosError('Not found', '404', undefined, undefined, {
      status: 404,
      statusText: '',
      data: {},
      headers: {},
      config: { headers: new AxiosHeaders() },
    })
    getDraft.mockRejectedValue(notFound)
    getAll.mockResolvedValue([
      {
        _id: 'r1',
        kind: ConfigReleaseKind.FormVersion,
        status: ConfigReleaseStatus.Released,
        releasedVersion: 1,
        requestedAt: '2026-12-01T08:00:00Z',
      },
    ])
    getVersion.mockResolvedValue(
      draft({ state: FormDefinitionState.Released, version: 1, variables: { freeTextRequired: true } }),
    )
    const editor = await loadedEditor()

    await editor.startDraft()

    expect(saveDraft).toHaveBeenCalledTimes(1)
    expect(saveDraft.mock.calls[0][1].variables).toEqual({ freeTextRequired: true })
  })
})
