import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { fireEvent, render, screen, within } from '@testing-library/vue'
import ElementPlus, { ElMessageBox } from 'element-plus'
import { AxiosError, AxiosHeaders } from 'axios'
import { ref } from 'vue'
import DataSourceAdminForm from '@/pages/DataSourceAdmin/DataSourceAdminForm.vue'
import { SAVE_DELAY_MS } from '@/composables/use-form-editor'
import { ConfigReleaseKind, ConfigReleaseStatus, type IConfigRelease } from '@/types/config-release.types'
import {
  BasicFieldRequired,
  BasicFieldSwitch,
  FormDefinitionState,
  FormElementType,
  type IBasicField,
  type IFormDefinition,
} from '@/types/form-definition.types'

const getMine = vi.fn()
const getBasicFields = vi.fn()
const getDraft = vi.fn()
const getVersion = vi.fn()
const saveDraft = vi.fn()
const validateDraft = vi.fn()
const requestRelease = vi.fn()
const getAll = vi.fn()
const getOne = vi.fn()
const showErrorMessage = vi.fn()
const showSuccessMessage = vi.fn()
const push = vi.fn()
let leaveGuard: () => Promise<boolean>

vi.mock('@/services/data-source-config/data-source-config.service', () => ({
  DataSourceConfigService: vi.fn().mockImplementation(() => ({ getMine })),
}))
vi.mock('@/services/form-definition/form-definition.service', () => ({
  FormDefinitionService: vi.fn().mockImplementation(() => ({
    getBasicFields,
    getDraft,
    getVersion,
    saveDraft,
    validateDraft,
    requestRelease,
  })),
}))
// FDPG-6: the notes section shows the guide's blocks; the shared guide's service is never called from this page.
vi.mock('@/services/guide/guide.service', () => ({ GuideService: vi.fn() }))
vi.mock('@/services/config-release/config-release.service', () => ({
  ConfigReleaseService: vi.fn().mockImplementation(() => ({ getAll, getOne })),
}))
vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({
    t: (key: string, values?: Record<string, unknown>, plural?: number) =>
      key + (values ? JSON.stringify(values) : '') + (plural === undefined ? '' : `#${plural}`),
    locale: ref('en'),
  })),
}))
vi.mock('vue-router', () => ({
  useRouter: () => ({ push }),
  onBeforeRouteLeave: (guard: () => Promise<boolean>) => {
    leaveGuard = guard
  },
}))
vi.mock('@/composables/use-notifications', () => ({
  default: vi.fn(() => ({ showErrorMessage, showSuccessMessage })),
}))

const catalogue: IBasicField[] = [
  { key: 'typeOfUse', d2: '1.1', page: 5, switch: BasicFieldSwitch.AlwaysOn, required: BasicFieldRequired.Always },
  {
    key: 'keywords',
    d2: '1.2',
    page: 6,
    switch: BasicFieldSwitch.OnOff,
    required: BasicFieldRequired.DataSourceChooses,
  },
]
const basicFields = [
  { key: 'typeOfUse', enabled: true, required: true },
  { key: 'keywords', enabled: true, required: false },
]

const notFound = new AxiosError('Not found', '404', undefined, undefined, {
  status: 404,
  statusText: '',
  data: {},
  headers: {},
  config: { headers: new AxiosHeaders() },
})
const conflict = new AxiosError('Conflict', '409', undefined, undefined, {
  status: 409,
  statusText: '',
  data: {},
  headers: {},
  config: { headers: new AxiosHeaders() },
})

const form = (state: FormDefinitionState, extra: Partial<IFormDefinition> = {}): IFormDefinition => ({
  _id: `${state}-id`,
  dataSourceKey: 'GEMTEX',
  state,
  basicFields,
  elements: [],
  variables: {},
  ...extra,
})

const released = form(FormDefinitionState.Released, {
  version: 1,
  elements: [
    {
      fieldId: 'f-size',
      page: 5,
      order: 0,
      type: FormElementType.ShortText,
      label: { de: 'Größe', en: 'Cohort size' },
      required: true,
      retired: false,
      maxLength: 500,
    },
  ],
})

const request = (status: ConfigReleaseStatus, extra: Partial<IConfigRelease> = {}): IConfigRelease => ({
  _id: `req-${status}`,
  dataSourceKey: 'GEMTEX',
  kind: ConfigReleaseKind.FormVersion,
  targetId: 'target',
  status,
  requestedBy: 'u1',
  requestedAt: '2026-12-15T10:00:00.000Z',
  ...extra,
})

const renderPage = async () => {
  const view = render(DataSourceAdminForm, { global: { plugins: [ElementPlus] } })
  await flushPromises()
  return view
}

const echoSave = () =>
  saveDraft.mockImplementation(async (_key: string, body: IFormDefinition) => ({
    ...form(FormDefinitionState.Draft),
    basicFields: body.basicFields.length ? body.basicFields : basicFields,
    elements: body.elements.map((element, index) => ({
      ...element,
      fieldId: element.fieldId ?? `new-${index}`,
      options: element.options?.map((option, optionIndex) => ({
        ...option,
        optionId: option.optionId ?? `opt-${index}-${optionIndex}`,
      })),
    })),
  }))

describe('DataSourceAdminForm.vue (FDPG-13)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    getMine.mockResolvedValue([{ key: 'GEMTEX', shortName: 'GeMTeX' }])
    getBasicFields.mockResolvedValue(catalogue)
    getDraft.mockRejectedValue(notFound)
    getAll.mockResolvedValue([])
    validateDraft.mockResolvedValue({ errors: [], warnings: [] })
    echoSave()
  })

  it('says so when the account holds no data source, or Admin has not created it yet', async () => {
    getMine.mockResolvedValueOnce([])
    const first = await renderPage()
    expect(screen.getByTestId('form-editor-no-access')).toBeTruthy()
    first.unmount()

    getMine.mockResolvedValueOnce([{ key: 'GEMTEX' }])
    await renderPage()
    expect(screen.getByTestId('form-editor-no-record')).toBeTruthy()
    expect(getDraft).not.toHaveBeenCalled()
  })

  it('shows an error when the state cannot be read', async () => {
    getAll.mockRejectedValueOnce(new Error('down'))
    await renderPage()
    expect(screen.getByTestId('form-editor-load-failed')).toBeTruthy()
  })

  it('starts version 1 from nothing, with the basic fields of page 5 first', async () => {
    await renderPage()
    expect(screen.getByTestId('form-editor-empty')).toBeTruthy()
    await fireEvent.click(screen.getByTestId('form-editor-start'))
    await flushPromises()
    expect(saveDraft).toHaveBeenCalledWith('GEMTEX', { basicFields: [], elements: [] })
    expect(screen.getByTestId('form-editor-basic-typeOfUse').textContent).toContain('admin.formEditor_alwaysAsked')
    expect(screen.getByTestId('form-editor-draft').textContent).toContain('admin.formEditor_draftOf{"version":1}')
  })

  it('shows the live version read only and starts a draft that copies it with its field ids', async () => {
    getAll.mockResolvedValue([request(ConfigReleaseStatus.Released, { releasedVersion: 1 })])
    getVersion.mockResolvedValue(released)
    await renderPage()
    expect(getVersion).toHaveBeenCalledWith('GEMTEX', 1)
    expect(screen.getByTestId('form-editor-live-banner')).toBeTruthy()
    expect(screen.queryByText('admin.formEditor_add')).toBeNull()
    expect(screen.getByTestId('form-editor-canvas').textContent).toContain('Cohort size')

    await fireEvent.click(screen.getByTestId('form-editor-start'))
    await flushPromises()
    const [, body] = saveDraft.mock.calls[0]
    expect(body.elements).toEqual([expect.objectContaining({ fieldId: 'f-size', page: 5, required: true })])
    expect(body.basicFields).toEqual(basicFields)
    expect(screen.getByText('admin.formEditor_add')).toBeTruthy()
  })

  it('shows the version that waits for Admin read only and offers no new draft', async () => {
    getAll.mockResolvedValue([request(ConfigReleaseStatus.Pending, { nextVersion: 1 })])
    getOne.mockResolvedValue({
      ...request(ConfigReleaseStatus.Pending),
      formVersion: form(FormDefinitionState.Pending),
    })
    await renderPage()
    expect(screen.getByTestId('form-editor-waiting')).toBeTruthy()
    expect(screen.getByTestId('form-editor-pending').textContent).toContain('{"version":1}')
    expect(screen.queryByTestId('form-editor-start')).toBeNull()
    expect(screen.queryByTestId('form-editor-request')).toBeNull()
  })

  it('does not name a live version while the first version waits (feedback 2, point 3)', async () => {
    getAll.mockResolvedValue([request(ConfigReleaseStatus.Pending, { nextVersion: 1 })])
    getOne.mockResolvedValue({
      ...request(ConfigReleaseStatus.Pending),
      formVersion: form(FormDefinitionState.Pending),
    })
    await renderPage()
    const banner = screen.getByTestId('form-editor-waiting').textContent ?? ''
    expect(banner).toContain('admin.formEditor_waitingTextFirst')
    expect(banner).not.toContain('"live"')
  })

  it('names the live version while a later version waits', async () => {
    getAll.mockResolvedValue([
      request(ConfigReleaseStatus.Released, { releasedVersion: 1 }),
      request(ConfigReleaseStatus.Pending, { _id: 'r2', nextVersion: 2 }),
    ])
    getVersion.mockResolvedValue(released)
    getOne.mockResolvedValue({
      ...request(ConfigReleaseStatus.Pending, { _id: 'r2', nextVersion: 2 }),
      formVersion: form(FormDefinitionState.Pending),
    })
    await renderPage()
    expect(screen.getByTestId('form-editor-waiting').textContent).toContain(
      'admin.formEditor_waitingText{"version":2,"live":1}',
    )
  })

  it("shows Admin's reason on a draft that was sent back", async () => {
    getDraft.mockResolvedValue(form(FormDefinitionState.SentBack))
    getAll.mockResolvedValue([
      request(ConfigReleaseStatus.SentBack, {
        targetId: 'SENT_BACK-id',
        sendBackReason: 'Please add the start date',
        decidedAt: '2026-12-15T11:00:00.000Z',
      }),
    ])
    await renderPage()
    expect(screen.getByTestId('form-editor-sent-back').textContent).toContain('Please add the start date')
  })

  it('adds a question, saves it with "Check for problems" and shows the problems the API found', async () => {
    getDraft.mockResolvedValue(form(FormDefinitionState.Draft))
    validateDraft.mockResolvedValue({
      errors: [{ code: 'QUESTION_LABEL_MISSING', fieldId: 'new-0', page: 5 }],
      warnings: [{ code: 'NO_OWN_QUESTIONS' }],
    })
    await renderPage()
    await fireEvent.click(screen.getByTestId(`form-editor-add-${FormElementType.ShortText}`))
    await fireEvent.update(screen.getByTestId('form-editor-label-en'), 'Why this cohort?')
    await fireEvent.click(screen.getByTestId('form-editor-check'))
    await flushPromises()

    expect(saveDraft).toHaveBeenCalledTimes(1)
    const [, body] = saveDraft.mock.calls[0]
    expect(body.elements).toEqual([
      expect.objectContaining({
        page: 5,
        order: 0,
        type: FormElementType.ShortText,
        label: { de: '', en: 'Why this cohort?' },
      }),
    ])
    expect(validateDraft).toHaveBeenCalledWith('GEMTEX')
    const problems = screen.getByTestId('form-editor-problems')
    expect(within(problems).getByTestId('form-editor-problem-QUESTION_LABEL_MISSING').textContent).toContain(
      'admin.formProblem_QUESTION_LABEL_MISSING',
    )
    expect(problems.textContent).toContain('"Why this cohort?"')
    expect(within(problems).getByTestId('form-editor-problem-NO_OWN_QUESTIONS')).toBeTruthy()
    // Each count with its own plural form: "1 error, 1 warning".
    expect(problems.textContent).toContain('admin.formEditor_errorCount{"n":1}#1')
    expect(problems.textContent).toContain('admin.formEditor_warningCount{"n":1}#1')
  })

  it('does not save again when the API gives the new question its id', async () => {
    getDraft.mockResolvedValue(form(FormDefinitionState.Draft))
    await renderPage()
    await fireEvent.click(screen.getByTestId(`form-editor-add-${FormElementType.ShortText}`))
    await fireEvent.click(screen.getByTestId('form-editor-check'))
    await flushPromises()
    expect(saveDraft).toHaveBeenCalledTimes(1)

    await new Promise((resolve) => setTimeout(resolve, SAVE_DELAY_MS + 100))
    await flushPromises()
    expect(saveDraft).toHaveBeenCalledTimes(1)
  })

  it('does not change a released question when its settings are only opened', async () => {
    getAll.mockResolvedValue([request(ConfigReleaseStatus.Released, { releasedVersion: 1 })])
    getVersion.mockResolvedValue(released)
    getDraft.mockResolvedValue(form(FormDefinitionState.Draft, { basedOnVersion: 1, elements: released.elements }))
    await renderPage()
    await fireEvent.click(screen.getByTestId('form-editor-element-0'))
    await new Promise((resolve) => setTimeout(resolve, SAVE_DELAY_MS + 100))
    await flushPromises()
    expect(saveDraft).not.toHaveBeenCalled()
    expect(screen.getByTestId('form-editor-settings')).toBeTruthy()
    expect(screen.queryByText('admin.formEditor_changeChanged')).toBeNull()

    await fireEvent.click(screen.getByTestId('form-editor-request'))
    await flushPromises()
    const list = screen.getByTestId('form-editor-request-changes').textContent ?? ''
    expect(list).toContain('admin.formEditor_noChanges')
    expect(list).not.toContain('admin.formEditor_changeChanged')
  })

  it('saves what is left before the page closes, and asks only when that save fails', async () => {
    getDraft.mockResolvedValue(form(FormDefinitionState.Draft))
    const confirm = vi.spyOn(ElMessageBox, 'confirm')
    await renderPage()
    await expect(leaveGuard()).resolves.toBe(true)
    expect(saveDraft).not.toHaveBeenCalled()

    await fireEvent.click(screen.getByTestId(`form-editor-add-${FormElementType.Heading}`))
    await expect(leaveGuard()).resolves.toBe(true)
    expect(saveDraft).toHaveBeenCalledTimes(1)
    expect(confirm).not.toHaveBeenCalled()

    saveDraft.mockRejectedValue(new Error('down'))
    await fireEvent.click(screen.getByTestId(`form-editor-add-${FormElementType.Date}`))
    confirm.mockRejectedValueOnce('cancel')
    await expect(leaveGuard()).resolves.toBe(false)
    expect(confirm).toHaveBeenCalledWith('admin.formEditor_leaveText', 'admin.formEditor_leaveTitle', {
      confirmButtonText: 'admin.formEditor_leaveConfirm',
      cancelButtonText: 'admin.formEditor_leaveStay',
      type: 'warning',
    })
    confirm.mockResolvedValueOnce('confirm')
    await expect(leaveGuard()).resolves.toBe(true)
    confirm.mockRestore()
  })

  it('lets the browser ask before the tab closes with changes not saved, and starts the save', async () => {
    getDraft.mockResolvedValue(form(FormDefinitionState.Draft))
    const view = await renderPage()
    const untouched = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(untouched)
    expect(untouched.defaultPrevented).toBe(false)

    await fireEvent.click(screen.getByTestId(`form-editor-add-${FormElementType.Heading}`))
    const closing = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(closing)
    expect(closing.defaultPrevented).toBe(true)
    await flushPromises()
    expect(saveDraft).toHaveBeenCalledTimes(1)

    view.unmount()
    const afterUnmount = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(afterUnmount)
    expect(afterUnmount.defaultPrevented).toBe(false)
  })

  it('shows "Type of use" as a question first on page 5, not again as a basic field, and keeps its marker', async () => {
    const typeOfUse = {
      fieldId: 'f-tou',
      basicField: 'typeOfUse' as const,
      page: 5,
      order: -1,
      type: FormElementType.MultipleChoice,
      label: { de: 'Art der Nutzung', en: 'Type of use' },
      required: true,
      retired: false,
      options: [{ optionId: 'o-1', label: { de: 'Forschung', en: 'Research' } }],
    }
    getDraft.mockResolvedValue(form(FormDefinitionState.Draft, { elements: [typeOfUse] }))
    await renderPage()
    expect(screen.queryByTestId('form-editor-basic-typeOfUse')).toBeNull()
    expect(within(screen.getByTestId('form-editor-element-0')).getByTestId('form-editor-basic-question')).toBeTruthy()
    await fireEvent.click(screen.getByTestId('form-editor-element-0'))
    expect(screen.getByTestId('form-editor-fixed')).toBeTruthy()
    expect(screen.queryByTestId('form-editor-remove')).toBeNull()

    await fireEvent.click(screen.getByTestId(`form-editor-add-${FormElementType.ShortText}`))
    await fireEvent.click(screen.getByTestId('form-editor-check'))
    await flushPromises()
    const [, body] = saveDraft.mock.calls[0]
    expect(body.elements[0]).toEqual(expect.objectContaining({ fieldId: 'f-tou', basicField: 'typeOfUse' }))
    expect(body.elements[1]).toEqual(expect.objectContaining({ type: FormElementType.ShortText }))
    expect('basicField' in body.elements[1]).toBe(false)
  })

  it('switches a basic field off on its page and saves the switch', async () => {
    getDraft.mockResolvedValue(form(FormDefinitionState.Draft))
    await renderPage()
    await fireEvent.click(screen.getByTestId('form-editor-page-6'))
    await fireEvent.click(screen.getByTestId('form-editor-basic-switch-keywords'))
    await fireEvent.click(screen.getByTestId('form-editor-check'))
    await flushPromises()
    const [, body] = saveDraft.mock.calls[0]
    expect(body.basicFields).toContainEqual({ key: 'keywords', enabled: false, required: false })
  })

  it('retires a released question and removes a new one from the draft', async () => {
    getAll.mockResolvedValue([request(ConfigReleaseStatus.Released, { releasedVersion: 1 })])
    getVersion.mockResolvedValue(released)
    getDraft.mockResolvedValue(form(FormDefinitionState.Draft, { basedOnVersion: 1, elements: released.elements }))
    await renderPage()
    await fireEvent.click(screen.getByTestId('form-editor-element-0'))
    expect(screen.getByTestId('form-editor-remove').textContent).toContain('admin.formEditor_retire')
    await fireEvent.click(screen.getByTestId('form-editor-remove'))
    expect(screen.getByTestId('form-editor-retired').textContent).toContain('Cohort size')

    await fireEvent.click(screen.getByTestId(`form-editor-add-${FormElementType.Date}`))
    expect(screen.getByTestId('form-editor-remove').textContent).toContain('admin.formEditor_remove')
    await fireEvent.click(screen.getByTestId('form-editor-remove'))
    await fireEvent.click(screen.getByTestId('form-editor-check'))
    await flushPromises()
    const [, body] = saveDraft.mock.calls[0]
    expect(body.elements).toEqual([expect.objectContaining({ fieldId: 'f-size', retired: true })])

    await fireEvent.click(screen.getByTestId('form-editor-ask-again-0'))
    expect(screen.queryByTestId('form-editor-retired')).toBeNull()
  })

  it('requests release with a note in both languages and blocks the request while the check finds an error', async () => {
    getDraft.mockResolvedValue(form(FormDefinitionState.Draft, { elements: released.elements }))
    validateDraft.mockResolvedValueOnce({
      errors: [{ code: 'CHOICE_TOO_FEW_OPTIONS', fieldId: 'f-size' }],
      warnings: [],
    })
    requestRelease.mockResolvedValue(form(FormDefinitionState.Pending))
    await renderPage()

    await fireEvent.click(screen.getByTestId('form-editor-request'))
    await flushPromises()
    expect(screen.getByTestId('form-editor-request-errors').textContent).toContain(
      'admin.formEditor_requestBlocked{"n":1}#1',
    )
    expect((screen.getByTestId('form-editor-send') as HTMLButtonElement).disabled).toBe(true)
    await fireEvent.click(screen.getByText('general.cancel'))

    await fireEvent.click(screen.getByTestId('form-editor-request'))
    await flushPromises()
    expect(screen.getByTestId('form-editor-request-changes').textContent).toContain('Cohort size')
    await fireEvent.update(screen.getByTestId('form-editor-note-en'), 'First version')
    expect((screen.getByTestId('form-editor-send') as HTMLButtonElement).disabled).toBe(true)
    await fireEvent.update(screen.getByTestId('form-editor-note-de'), 'Erste Version')
    getDraft.mockRejectedValue(notFound)
    await fireEvent.click(screen.getByTestId('form-editor-send'))
    await flushPromises()

    expect(requestRelease).toHaveBeenCalledWith('GEMTEX', { de: 'Erste Version', en: 'First version' })
    expect(showSuccessMessage).toHaveBeenCalledWith('admin.formEditor_sent{"version":1}')
  })

  it('says so when the API refuses the request, and reads the state again', async () => {
    getDraft.mockResolvedValue(form(FormDefinitionState.Draft))
    requestRelease.mockRejectedValue(conflict)
    await renderPage()
    await fireEvent.click(screen.getByTestId('form-editor-request'))
    await flushPromises()
    await fireEvent.update(screen.getByTestId('form-editor-note-en'), 'Note')
    await fireEvent.update(screen.getByTestId('form-editor-note-de'), 'Notiz')
    await fireEvent.click(screen.getByTestId('form-editor-send'))
    await flushPromises()
    expect(showErrorMessage).toHaveBeenCalledWith('admin.formEditor_requestConflict')
    expect(getMine).toHaveBeenCalledTimes(2)
  })

  it('shows that the draft could not be saved and does not run the check', async () => {
    getDraft.mockResolvedValue(form(FormDefinitionState.Draft))
    saveDraft.mockRejectedValueOnce(new Error('down'))
    await renderPage()
    await fireEvent.click(screen.getByTestId(`form-editor-add-${FormElementType.Heading}`))
    await fireEvent.click(screen.getByTestId('form-editor-check'))
    await flushPromises()
    expect(validateDraft).not.toHaveBeenCalled()
    expect(showErrorMessage).toHaveBeenCalledWith('admin.formEditor_saveFailed')
    expect(screen.getByTestId('form-editor-save-failed')).toBeTruthy()
  })
})
