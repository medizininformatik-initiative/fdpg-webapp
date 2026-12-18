import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { fireEvent, render, screen, within } from '@testing-library/vue'
import ElementPlus, { ElMessageBox } from 'element-plus'
import { AxiosError, AxiosHeaders } from 'axios'
import { ref } from 'vue'
import AdminGuide from '@/pages/Admin/AdminGuide.vue'
import { GuideBlockType, GuideProblemCode, GuideState, type IGuideDraft, type IGuideVersion } from '@/types/guide.types'

const getDraft = vi.fn()
const getCurrent = vi.fn()
const saveDraft = vi.fn()
const discardDraft = vi.fn()
const release = vi.fn()
const uploadGuideImage = vi.fn()
const getGuideImage = vi.fn()
const showErrorMessage = vi.fn()
const showSuccessMessage = vi.fn()

vi.mock('@/services/guide/guide.service', () => ({
  GuideService: vi.fn().mockImplementation(() => ({
    getDraft,
    getCurrent,
    saveDraft,
    discardDraft,
    release,
    uploadImage: uploadGuideImage,
    getImage: getGuideImage,
  })),
}))
vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({
    t: (key: string, values?: Record<string, unknown>) => key + (values ? JSON.stringify(values) : ''),
    locale: ref('en'),
  })),
}))
vi.mock('@/composables/use-notifications', () => ({
  default: vi.fn(() => ({ showErrorMessage, showSuccessMessage })),
}))
// Quill needs a real browser; a text area stands in for it.
vi.mock('@/components/FdpgTextEditor.vue', () => ({
  default: {
    props: ['modelValue'],
    emits: ['update:modelValue'],
    template:
      '<textarea :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" data-testid="editor" />',
  },
}))

const released: IGuideVersion = {
  state: GuideState.Released,
  version: 2,
  blocks: [{ type: GuideBlockType.Heading, text: { de: 'Start', en: 'Start' } }],
  statements: [{ statementId: 's1', text: { de: '<p>Ja</p>', en: '<p>Yes</p>' } }],
}
const draft = (problems: IGuideDraft['problems'] = []): IGuideDraft => ({
  ...released,
  state: GuideState.Draft,
  version: undefined,
  basedOnVersion: 2,
  problems,
})

const conflict = new AxiosError('Conflict', '409', undefined, undefined, {
  status: 409,
  statusText: '',
  data: {},
  headers: {},
  config: { headers: new AxiosHeaders() },
})

const renderPage = async () => {
  render(AdminGuide, { global: { plugins: [ElementPlus] } })
  await flushPromises()
}

describe('AdminGuide.vue (FDPG-6)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useRealTimers()
    getCurrent.mockResolvedValue(released)
    getDraft.mockResolvedValue(undefined)
    getGuideImage.mockResolvedValue(new Blob(['png'], { type: 'image/png' }))
    URL.createObjectURL = vi.fn(() => 'blob:picture')
  })

  it('starts from the released version while there is no draft, and cannot release nothing', async () => {
    await renderPage()

    expect(screen.getByTestId('guide-released-version')).toHaveTextContent('admin.guide_releasedVersion{"version":2}')
    expect(screen.queryByTestId('guide-draft-state')).not.toBeInTheDocument()
    expect((screen.getByTestId('guide-block-1-input') as HTMLInputElement).value).toBe('Start')
    expect(screen.getByTestId('guide-release')).toBeDisabled()
    expect(screen.getByTestId('guide-discard')).toBeDisabled()
  })

  it('saves a change as the draft after a short pause, keeping the statement ids', async () => {
    vi.useFakeTimers()
    saveDraft.mockResolvedValue(draft())
    await renderPage()

    await fireEvent.update(screen.getByTestId('guide-block-1-input'), 'Before you start')
    await vi.advanceTimersByTimeAsync(2000)
    await flushPromises()

    expect(saveDraft).toHaveBeenCalledTimes(1)
    expect(saveDraft.mock.calls[0][0]).toEqual({
      blocks: [{ type: GuideBlockType.Heading, text: { de: 'Start', en: 'Before you start' } }],
      statements: [{ statementId: 's1', text: { de: '<p>Ja</p>', en: '<p>Yes</p>' } }],
    })
    expect(screen.getByTestId('guide-draft-state')).toHaveTextContent('admin.guide_draftBasedOn{"version":2}')
    expect(screen.getByTestId('guide-release')).not.toBeDisabled()
  })

  it('blocks the release while the draft has errors, and lists warnings without blocking', async () => {
    getDraft.mockResolvedValue(
      draft([
        { level: 'ERROR', code: GuideProblemCode.EmptyStatement, statement: 1 },
        { level: 'WARNING', code: GuideProblemCode.MissingLanguage, block: 1, language: 'de' },
      ]),
    )
    await renderPage()

    expect(screen.getByTestId('guide-errors')).toHaveTextContent('admin.guide_problemEmpty')
    expect(screen.getByTestId('guide-warnings')).toHaveTextContent('admin.guide_problemMissingLanguage')
    expect(screen.getByTestId('guide-release')).toBeDisabled()
  })

  it('shows a statement in one language only as an error that blocks the release', async () => {
    getDraft.mockResolvedValue(
      draft([{ level: 'ERROR', code: GuideProblemCode.MissingLanguage, statement: 2, language: 'en' }]),
    )
    await renderPage()

    expect(screen.getByTestId('guide-errors')).toHaveTextContent('admin.guide_problemStatementLanguage')
    expect(screen.queryByTestId('guide-warnings')).toBeNull()
    expect(screen.getByTestId('guide-release')).toBeDisabled()
  })

  it('releases the draft as the next version after confirmation', async () => {
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    getDraft.mockResolvedValueOnce(
      draft([{ level: 'WARNING', code: GuideProblemCode.MissingLanguage, block: 1, language: 'de' }]),
    )
    release.mockResolvedValue({ ...released, version: 3 })
    await renderPage()

    expect(screen.getByTestId('guide-release')).toHaveTextContent('admin.guide_release{"version":3}')
    await fireEvent.click(screen.getByTestId('guide-release'))
    await flushPromises()

    expect(release).toHaveBeenCalledTimes(1)
    expect(showSuccessMessage).toHaveBeenCalledWith('admin.guide_released{"version":3}')
    expect(getDraft).toHaveBeenCalledTimes(2)
  })

  it('says when the draft changed while it was being released', async () => {
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    getDraft.mockResolvedValue(draft())
    release.mockRejectedValue(conflict)
    await renderPage()

    await fireEvent.click(screen.getByTestId('guide-release'))
    await flushPromises()

    expect(showErrorMessage).toHaveBeenCalledWith('admin.guide_releaseConflict')
  })

  it('discards the draft after confirmation and goes back to the released version', async () => {
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    getDraft.mockResolvedValueOnce(draft())
    discardDraft.mockResolvedValue(undefined)
    await renderPage()

    await fireEvent.click(screen.getByTestId('guide-discard'))
    await flushPromises()

    expect(discardDraft).toHaveBeenCalledTimes(1)
    expect(screen.queryByTestId('guide-draft-state')).not.toBeInTheDocument()
  })

  it('waits for a save that started while the discard dialog was open', async () => {
    vi.useFakeTimers()
    let confirmDiscard: (value: unknown) => void = () => undefined
    vi.spyOn(ElMessageBox, 'confirm').mockReturnValue(
      new Promise<unknown>((resolve) => (confirmDiscard = resolve)) as unknown as ReturnType<
        typeof ElMessageBox.confirm
      >,
    )
    let finishSave: (value: IGuideDraft) => void = () => undefined
    saveDraft.mockReturnValueOnce(new Promise<IGuideDraft>((resolve) => (finishSave = resolve)))
    discardDraft.mockResolvedValue(undefined)
    getDraft.mockResolvedValueOnce(draft())
    await renderPage()

    // Admin types and opens "Discard draft"; the autosave starts behind the dialog.
    await fireEvent.update(screen.getByTestId('guide-block-1-input'), 'Before you start')
    await fireEvent.click(screen.getByTestId('guide-discard'))
    await vi.advanceTimersByTimeAsync(2000)
    await flushPromises()
    expect(saveDraft).toHaveBeenCalledTimes(1)

    confirmDiscard('confirm')
    await flushPromises()
    expect(discardDraft).not.toHaveBeenCalled()

    finishSave(draft())
    await flushPromises()
    expect(discardDraft).toHaveBeenCalledTimes(1)
    expect(saveDraft.mock.invocationCallOrder[0]).toBeLessThan(discardDraft.mock.invocationCallOrder[0])
  })

  it('gives a new statement its id even when Admin moves it while the save runs', async () => {
    vi.useFakeTimers()
    let finishSave: (value: IGuideDraft) => void = () => undefined
    saveDraft.mockReturnValueOnce(new Promise<IGuideDraft>((resolve) => (finishSave = resolve)))
    saveDraft.mockResolvedValue(draft())
    await renderPage()

    await fireEvent.click(screen.getByTestId('guide-add-statement'))
    await fireEvent.update(screen.getByTestId('guide-statement-2-editor'), '<p>New</p>')
    await vi.advanceTimersByTimeAsync(2000)
    await flushPromises()
    expect(saveDraft.mock.calls[0][0].statements.map((s: { statementId?: string }) => s.statementId)).toEqual([
      's1',
      undefined,
    ])

    // The new statement moves to the top before the API answers.
    await fireEvent.click(within(screen.getByTestId('guide-statement-2')).getByLabelText('admin.guide_moveUp'))
    finishSave({
      ...draft(),
      statements: [
        { statementId: 's1', text: { de: '<p>Ja</p>', en: '<p>Yes</p>' } },
        { statementId: 's-new', text: { en: '<p>New</p>' } },
      ],
    })
    await flushPromises()
    await vi.advanceTimersByTimeAsync(2000)
    await flushPromises()

    expect(saveDraft).toHaveBeenCalledTimes(2)
    expect(saveDraft.mock.calls[1][0].statements.map((s: { statementId?: string }) => s.statementId)).toEqual([
      's-new',
      's1',
    ])
  })

  it('adds a picture through the upload dialog and saves it with both alternative texts', async () => {
    vi.useFakeTimers()
    uploadGuideImage.mockResolvedValue({ imageId: 'img-1', mimetype: 'image/png', size: 2048 })
    saveDraft.mockResolvedValue(draft())
    await renderPage()

    await fireEvent.click(screen.getByTestId('guide-add-image'))
    await flushPromises()
    const input = screen.getByTestId('text-image-file') as HTMLInputElement
    Object.defineProperty(input, 'files', { value: [new File(['png'], 'steps.png', { type: 'image/png' })] })
    await fireEvent.change(input)
    expect(screen.getByTestId('text-image-submit')).toBeDisabled()
    await fireEvent.update(screen.getByTestId('text-image-alt-de'), 'Die Schritte')
    await fireEvent.update(screen.getByTestId('text-image-alt-en'), 'The steps')
    await fireEvent.click(screen.getByTestId('text-image-submit'))
    await flushPromises()

    expect(uploadGuideImage).toHaveBeenCalledWith(expect.any(File))
    expect(screen.getByTestId('guide-block-2')).toHaveTextContent('admin.guide_blockImage')
    expect((screen.getByTestId('guide-block-2-alt') as HTMLInputElement).value).toBe('The steps')

    await vi.advanceTimersByTimeAsync(2000)
    await flushPromises()
    expect(saveDraft.mock.calls.at(-1)?.[0].blocks[1]).toEqual({
      type: GuideBlockType.Image,
      imageId: 'img-1',
      alt: { de: 'Die Schritte', en: 'The steps' },
    })
  })

  it('names a picture without its alternative text as an error that blocks the release', async () => {
    getDraft.mockResolvedValue(
      draft([{ level: 'ERROR', code: GuideProblemCode.MissingAltText, block: 1, language: 'de' }]),
    )
    await renderPage()

    expect(screen.getByTestId('guide-errors')).toHaveTextContent('admin.guide_problemMissingAlt')
    expect(screen.getByTestId('guide-release')).toBeDisabled()
  })

  it('adds a statement and a block of each kind', async () => {
    await renderPage()

    await fireEvent.click(screen.getByTestId('guide-add-list'))
    await fireEvent.click(screen.getByTestId('guide-add-note'))
    expect(screen.getByTestId('guide-block-2-item-1')).toBeInTheDocument()
    expect(screen.getByTestId('guide-block-3')).toHaveTextContent('admin.guide_blockNote')

    await fireEvent.click(screen.getByTestId('guide-add-statement'))
    expect(screen.getByTestId('guide-statement-2')).toBeInTheDocument()
  })
})
