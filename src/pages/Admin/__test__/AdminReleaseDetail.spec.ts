import AdminReleaseDetail from '@/pages/Admin/AdminReleaseDetail.vue'
import { ConfigReleaseKind, ConfigReleaseStatus, type IConfigReleaseDetail } from '@/types/config-release.types'
import { TemplateStatus, type IConfigTemplate } from '@/types/config-template.types'
import { VariableMethod } from '@/types/data-source-config.types'
import { ProblemLevel } from '@/types/data-dictionary.types'
import {
  BasicFieldRequired,
  BasicFieldSwitch,
  FormDefinitionState,
  FormElementType,
  WizardPage,
  type IBasicField,
  type IFormDefinition,
} from '@/types/form-definition.types'
import { AxiosError, AxiosHeaders } from 'axios'
import { fireEvent, render, screen } from '@testing-library/vue'
import { flushPromises } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getOne = vi.fn()
const release = vi.fn()
const sendBack = vi.fn()
const getDataSource = vi.fn()
const getBasicFields = vi.fn()
const getVersion = vi.fn()
const push = vi.fn()
const showErrorMessage = vi.fn()
const showSuccessMessage = vi.fn()
const downloadTemplate = vi.fn()
const downloadBlob = vi.fn()
const getCurrentGuide = vi.fn()

vi.mock('@/services/config-release/config-release.service', () => ({
  ConfigReleaseService: vi.fn().mockImplementation(() => ({ getOne, release, sendBack })),
}))
vi.mock('@/services/data-source-config/data-source-config.service', () => ({
  DataSourceConfigService: vi.fn().mockImplementation(() => ({ getOne: getDataSource })),
}))
vi.mock('@/services/form-definition/form-definition.service', () => ({
  FormDefinitionService: vi.fn().mockImplementation(() => ({ getBasicFields, getVersion })),
}))
vi.mock('@/services/config-template/config-template.service', () => ({
  ConfigTemplateService: vi.fn().mockImplementation(() => ({ download: downloadTemplate })),
}))
vi.mock('@/services/guide/guide.service', () => ({
  GuideService: vi.fn().mockImplementation(() => ({ getCurrent: getCurrentGuide })),
}))
vi.mock('@/utils/download-blob.util', () => ({
  downloadBlob: (blob: Blob, fileName: string) => downloadBlob(blob, fileName),
}))
vi.mock('vue-router', () => ({ useRouter: vi.fn(() => ({ push })) }))
vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({
    t: (key: string, params?: Record<string, unknown>) => (params ? `${key} ${Object.values(params).join(' ')}` : key),
    locale: ref('en'),
  })),
}))
vi.mock('@/composables/use-notifications', () => ({
  default: vi.fn(() => ({ showErrorMessage, showSuccessMessage })),
}))

const httpError = (status: number) =>
  new AxiosError('Request failed', String(status), undefined, undefined, {
    status,
    statusText: '',
    data: {},
    headers: {},
    config: { headers: new AxiosHeaders() },
  })

const basicFields: IBasicField[] = [
  {
    key: 'projectTitle',
    d2: '1.2',
    page: WizardPage.ProjectDetails,
    switch: BasicFieldSwitch.AlwaysOn,
    required: BasicFieldRequired.Always,
  },
  {
    key: 'keywords',
    d2: '1.2',
    page: WizardPage.ProjectDetails,
    switch: BasicFieldSwitch.OnOff,
    required: BasicFieldRequired.DataSourceChooses,
  },
]

const formVersion: IFormDefinition = {
  _id: 'f1',
  dataSourceKey: 'GEMTEX',
  state: FormDefinitionState.Pending,
  basedOnVersion: 3,
  basicFields: [
    { key: 'projectTitle', enabled: true, required: true },
    { key: 'keywords', enabled: false, required: false },
  ],
  elements: [
    {
      fieldId: 'e1',
      page: 6,
      order: 1,
      type: FormElementType.ShortText,
      label: { en: 'Which ward?' },
      required: true,
    },
  ],
  variables: {},
}

const formRequest = (overrides: Partial<IConfigReleaseDetail> = {}): IConfigReleaseDetail => ({
  _id: 'r1',
  dataSourceKey: 'GEMTEX',
  kind: ConfigReleaseKind.FormVersion,
  targetId: 'f1',
  status: ConfigReleaseStatus.Pending,
  changeNote: { en: 'A new question on page 6' },
  requestedBy: 'dsadmin-gemtex',
  requestedAt: '2026-12-12T08:00:00Z',
  nextVersion: 4,
  formVersion,
  ...overrides,
})

const waveRequest = (overrides: Partial<IConfigReleaseDetail> = {}): IConfigReleaseDetail => ({
  _id: 'r2',
  dataSourceKey: 'RKI_PANEL',
  kind: ConfigReleaseKind.WaveFile,
  targetId: 'w1',
  wave: '2024',
  status: ConfigReleaseStatus.Pending,
  requestedBy: 'dsadmin-rki',
  requestedAt: '2026-12-13T08:00:00Z',
  targetVersion: '1.1',
  waveFile: {
    _id: 'w1',
    readable: true,
    wave: '2024',
    version: '1.1',
    summary: { variables: 576, level1: 8, level2: 30, questionnaires: ['A'], errors: 0, warnings: 1 },
    fileName: 'panel-2024.json',
    fileSize: 204800,
    uploadedAt: '2026-12-11T10:00:00Z',
    problems: [{ level: ProblemLevel.Warning, code: 'NO_LEVEL_2', variable: 'age' }],
    changes: { againstFileId: 'w0', againstVersion: '1.0', added: ['new1'], removed: [], changed: ['age'] },
  },
  ...overrides,
})

const templateRequest = (template: Partial<IConfigTemplate> = {}): IConfigReleaseDetail =>
  waveRequest({
    kind: ConfigReleaseKind.Template,
    dataSourceKey: 'GEMTEX',
    targetId: 't1',
    wave: undefined,
    waveFile: undefined,
    targetVersion: undefined,
    nextVersion: 1,
    template: {
      _id: 't1',
      dataSourceKey: 'GEMTEX',
      fileName: 'variables.xlsx',
      fileSize: 20480,
      mimetype: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      fdpgFormat: true,
      columns: ['Item', 'Description', 'Needed (x)'],
      status: TemplateStatus.Pending,
      uploadedAt: '2026-12-12T09:00:00Z',
      uploadedBy: 'dsadmin-gemtex',
      ...template,
    },
  })

const dialogStub = {
  props: ['title', 'modelValue'],
  template: '<div v-if="modelValue"><h3>{{ title }}</h3><slot /><slot name="footer" /></div>',
}

const renderPage = async () => {
  render(AdminReleaseDetail, {
    props: { id: 'r1' },
    global: {
      plugins: [ElementPlus],
      stubs: { ElDialog: dialogStub, RouterLink: { props: ['to'], template: '<a><slot /></a>' } },
    },
  })
  await flushPromises()
}

describe('AdminReleaseDetail.vue, the "Changes" tab (FDPG-17)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getBasicFields.mockResolvedValue(basicFields)
    getDataSource.mockResolvedValue({ key: 'GEMTEX', shortName: 'GeMTeX', variableMethod: VariableMethod.A })
  })

  const released = (overrides: Partial<IFormDefinition> = {}): IFormDefinition => ({
    ...formVersion,
    state: FormDefinitionState.Released,
    version: 3,
    ...overrides,
  })

  it('compares the requested version with the last released one', async () => {
    getOne.mockResolvedValue(formRequest())
    getVersion.mockResolvedValue(released({ elements: [] }))
    await renderPage()

    expect(getVersion).toHaveBeenCalledWith('GEMTEX', 3)
    const tab = screen.getByTestId('release-changes')
    expect(tab).toHaveTextContent('admin.releases_changesLead 4 3')
    const row = tab.querySelector('tr[data-change="added"]')!
    expect(row).toHaveTextContent('admin.releases_changesType_added')
    expect(row).toHaveTextContent('Which ward?')
    expect(row).toHaveTextContent('6. sidebar.ProjectDetails')
    expect(row).toHaveTextContent('admin.releases_changes_added')
    expect(screen.getByRole('tab', { name: 'admin.releases_changesTabCount 1' })).toBeInTheDocument()
  })

  it('names a switched basic field with the label researchers see', async () => {
    getOne.mockResolvedValue(formRequest())
    getVersion.mockResolvedValue(
      released({
        basicFields: [
          { key: 'projectTitle', enabled: true, required: true },
          { key: 'keywords', enabled: true, required: false },
        ],
      }),
    )
    await renderPage()

    const row = screen.getByTestId('release-changes').querySelector('tr[data-kind="basicField"]')!
    expect(row).toHaveTextContent('proposal.keywords')
    expect(row).toHaveTextContent('admin.releases_changes_switchedOff')
  })

  it('compares a released request with the version before it', async () => {
    getOne.mockResolvedValue(formRequest({ status: ConfigReleaseStatus.Released, releasedVersion: 4, nextVersion: 5 }))
    await renderPage()

    expect(getVersion).toHaveBeenCalledWith('GEMTEX', 3)
  })

  it('names the version a sent-back request would have got in its title (feedback 2, point 2)', async () => {
    getOne.mockResolvedValue(
      formRequest({
        status: ConfigReleaseStatus.SentBack,
        sendBackReason: 'Zu wenig',
        nextVersion: undefined,
        sentBackVersion: 1,
      }),
    )
    await renderPage()

    const title = screen.getByRole('heading', { level: 2 })
    expect(title.textContent).toMatch(/^admin\.releases_title \S+ admin\.releases_kind_FORM_VERSION 1 /)
  })

  it('leaves the number out of the title of a request sent back before the API kept it', async () => {
    getOne.mockResolvedValue(formRequest({ status: ConfigReleaseStatus.SentBack, nextVersion: undefined }))
    await renderPage()

    expect(screen.getByRole('heading', { level: 2 }).textContent).toMatch(/^admin\.releases_titleNoVersion /)
  })

  it('says "No change" when the versions ask the same', async () => {
    getOne.mockResolvedValue(formRequest())
    getVersion.mockResolvedValue(released())
    await renderPage()

    expect(screen.getByTestId('release-changes-none')).toHaveTextContent('admin.releases_changesNone 3')
  })

  it('says "First version" for version 1 and reads nothing', async () => {
    getOne.mockResolvedValue(formRequest({ nextVersion: 1 }))
    await renderPage()

    expect(getVersion).not.toHaveBeenCalled()
    expect(screen.getByTestId('release-changes-first')).toHaveTextContent('admin.releases_changesFirst')
  })

  it('keeps the review usable when the version before cannot be read', async () => {
    getOne.mockResolvedValue(formRequest())
    getVersion.mockRejectedValue(httpError(500))
    await renderPage()

    expect(screen.getByTestId('release-changes-error')).toHaveTextContent('general.errorFetchingData')
    expect(screen.getByTestId('release-release')).toBeInTheDocument()
  })

  it("shows the free text's info text of a Method A version (FDPG-61)", async () => {
    getOne.mockResolvedValue(
      formRequest({ formVersion: { ...formVersion, variables: { freeTextInfo: { en: 'Name the waves.' } } } }),
    )
    await renderPage()

    expect(screen.getByTestId('release-free-text-info')).toHaveTextContent('Name the waves.')
  })
})

describe('AdminReleaseDetail.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getBasicFields.mockResolvedValue(basicFields)
    getDataSource.mockResolvedValue({ key: 'GEMTEX', shortName: 'GeMTeX' })
    getOne.mockResolvedValue(formRequest())
    getVersion.mockResolvedValue({ ...formVersion, state: FormDefinitionState.Released, version: 3 })
  })

  it('shows the field list with a basic field the version switched off marked "Not asked"', async () => {
    await renderPage()

    const list = screen.getByTestId('release-field-list')
    // N5: the label researchers see in the preview, not a second name.
    expect(list).toHaveTextContent('D2 1.2 proposal.projectTitle')
    expect(list).toHaveTextContent('Which ward?')
    expect(screen.getByTestId('release-not-asked')).toHaveTextContent('admin.releases_notAsked')
  })

  it('lists a field added to the catalogue after the version was stored as asked and optional (FDPG-7)', async () => {
    getBasicFields.mockResolvedValue([
      ...basicFields,
      {
        key: 'projectAbbreviation',
        d2: '1.2',
        page: WizardPage.ProjectDetails,
        switch: BasicFieldSwitch.OnOff,
        required: BasicFieldRequired.Never,
        researcherPage: WizardPage.DataSources,
      },
    ])
    await renderPage()

    const abbreviation = screen.getByTestId('release-field-list').querySelector('[data-basic="projectAbbreviation"]')
    expect(abbreviation).toHaveTextContent('D2 1.2 proposal.projectAbbreviation')
    expect(abbreviation).toHaveTextContent('admin.releases_optional')
    expect(abbreviation).not.toHaveClass('not-asked')
    // Researchers fill it in on page 1 (18 December 2026).
    expect(abbreviation).toHaveTextContent('admin.basicField_filledOnPage')
    expect(screen.getByTestId('release-field-list').querySelector('[data-basic="projectTitle"]')).not.toHaveTextContent(
      'admin.basicField_filledOnPage',
    )
  })

  it('opens on the changes and previews the version under review in a tab of its own', async () => {
    await renderPage()

    expect(screen.getByTestId('release-changes')).toBeVisible()
    expect(screen.getByTestId('release-field-list')).not.toBeVisible()
    expect(screen.getByTestId('release-preview')).not.toBeVisible()

    await fireEvent.click(screen.getByRole('tab', { name: 'admin.releases_previewSlot' }))

    const preview = screen.getByTestId('release-preview')
    expect(preview).toBeVisible()
    expect(screen.getByTestId('release-field-list')).not.toBeVisible()

    await fireEvent.click(preview.querySelector('input[type="radio"][value="6"]') as HTMLInputElement)

    expect(preview).toHaveTextContent('Which ward?')
    expect(screen.getByTestId('configured-form-preview-basic-keywords')).toHaveTextContent(
      'proposal.configuredForm_notAsked',
    )
  })

  it('previews pages 2 and 9 with the released guide, naming the data source on page 9 (FDPG-17)', async () => {
    getCurrentGuide.mockResolvedValue({
      version: 2,
      blocks: [{ type: 'TEXT', text: { en: 'Read this first' } }],
      statements: [{ statementId: 's1', text: { en: '<p>I agree</p>' } }],
    })
    await renderPage()
    await fireEvent.click(screen.getByRole('tab', { name: 'admin.releases_previewSlot' }))
    const preview = screen.getByTestId('release-preview')

    await fireEvent.click(preview.querySelector('input[type="radio"][value="2"]') as HTMLInputElement)
    await flushPromises()
    expect(screen.getByTestId('guide-page')).toHaveTextContent('Read this first')

    await fireEvent.click(preview.querySelector('input[type="radio"][value="9"]') as HTMLInputElement)
    await flushPromises()
    expect(screen.getByTestId('final-check-part-preview')).toHaveTextContent('GeMTeX')
    expect(screen.getByTestId('final-check-statement-s1')).toHaveTextContent('I agree')
    expect(getCurrentGuide).toHaveBeenCalledTimes(1)
  })

  it('keeps the review tick while Admin moves between the tabs', async () => {
    await renderPage()

    await fireEvent.click(screen.getByTestId('release-reviewed').querySelector('input') as HTMLInputElement)
    await fireEvent.click(screen.getByRole('tab', { name: 'admin.releases_previewSlot' }))

    expect(screen.getByTestId('release-release')).not.toBeDisabled()
  })

  it('gates "Release" behind the review tick', async () => {
    await renderPage()

    expect(screen.getByTestId('release-release')).toBeDisabled()

    await fireEvent.click(screen.getByTestId('release-reviewed').querySelector('input') as HTMLInputElement)

    expect(screen.getByTestId('release-release')).not.toBeDisabled()
  })

  it('releases the request and says which number it got', async () => {
    release.mockResolvedValue(formRequest({ status: ConfigReleaseStatus.Released, releasedVersion: 4 }))
    await renderPage()

    await fireEvent.click(screen.getByTestId('release-reviewed').querySelector('input') as HTMLInputElement)
    await fireEvent.click(screen.getByTestId('release-release'))
    await flushPromises()

    expect(release).toHaveBeenCalledWith('r1')
    expect(showSuccessMessage).toHaveBeenCalledWith('admin.releases_released 4')
    expect(screen.queryByTestId('release-release')).not.toBeInTheDocument()
  })

  it('needs a reason before it sends a request back', async () => {
    sendBack.mockResolvedValue(formRequest({ status: ConfigReleaseStatus.SentBack, sendBackReason: 'Zu wenig' }))
    await renderPage()

    await fireEvent.click(screen.getByTestId('release-send-back'))
    expect(screen.getByTestId('send-back-confirm')).toBeDisabled()

    await fireEvent.update(screen.getByTestId('send-back-reason'), ' Zu wenig ')
    await fireEvent.click(screen.getByTestId('send-back-confirm'))
    await flushPromises()

    expect(sendBack).toHaveBeenCalledWith('r1', 'Zu wenig')
    expect(showSuccessMessage).toHaveBeenCalledWith('admin.releases_sentBackTo dsadmin-gemtex')
  })

  it('reloads and says so when another Admin has decided the request first', async () => {
    release.mockRejectedValue(httpError(409))
    await renderPage()

    await fireEvent.click(screen.getByTestId('release-reviewed').querySelector('input') as HTMLInputElement)
    await fireEvent.click(screen.getByTestId('release-release'))
    await flushPromises()

    expect(showErrorMessage).toHaveBeenCalledWith('admin.releases_decidedAlready')
    expect(getOne).toHaveBeenCalledTimes(2)
  })

  it('shows the check report of a wave file and what changed against the released version', async () => {
    getOne.mockResolvedValue(waveRequest())
    getDataSource.mockResolvedValue({ key: 'RKI_PANEL', shortName: 'RKI Panel' })

    await renderPage()

    const block = screen.getByTestId('release-wave-file')
    expect(block).toHaveTextContent('panel-2024.json')
    expect(screen.getByTestId('release-variable-count')).toHaveTextContent('576')
    expect(screen.getByTestId('release-problems')).toHaveTextContent('dataDictionary.problem_NO_LEVEL_2')
    expect(block).toHaveTextContent('admin.releases_changedAgainst 1.0')
    expect(getBasicFields).not.toHaveBeenCalled()
  })

  it('refuses to release a wave file whose check failed', async () => {
    getOne.mockResolvedValue(waveRequest({ blocked: true }))

    await renderPage()

    expect(screen.getByTestId('release-blocked')).toBeInTheDocument()
    expect(screen.getByTestId('release-release')).toBeDisabled()
    expect(screen.getByTestId('release-reviewed').querySelector('input')).toBeDisabled()
  })

  it('says a form version whose document is gone is replaced, and shows no field list for it', async () => {
    getOne.mockResolvedValue(formRequest({ targetMissing: true, formVersion: undefined }))

    await renderPage()

    expect(screen.getByTestId('release-target-missing')).toHaveTextContent('admin.releases_targetReplaced')
    expect(screen.getByTestId('release-field-list')).toHaveTextContent('admin.releases_targetReplaced')
    expect(screen.getByTestId('release-field-list')).not.toHaveTextContent('admin.releases_noFields')
    expect(screen.queryByTestId('release-preview')).not.toBeInTheDocument()
  })

  it('refuses to release a form version whose document is gone, and still offers the send-back', async () => {
    getOne.mockResolvedValue(formRequest({ targetMissing: true, formVersion: undefined }))

    await renderPage()

    expect(screen.getByTestId('release-reviewed').querySelector('input')).toBeDisabled()
    expect(screen.getByTestId('release-release')).toBeDisabled()
    expect(screen.getByTestId('release-send-back')).not.toBeDisabled()
    expect(screen.getByTestId('release-target-missing')).toHaveTextContent('admin.releases_targetReplacedLead')
  })

  it('shows the template, what its header row said and the way to the file itself', async () => {
    getOne.mockResolvedValue(templateRequest())
    downloadTemplate.mockResolvedValue(new Blob(['x']))

    await renderPage()
    await fireEvent.click(screen.getByTestId('release-template-download'))

    expect(screen.getByTestId('release-template-format')).toHaveTextContent('admin.releases_fdpgFormat')
    expect(screen.getByTestId('release-template-columns')).toHaveTextContent('Item · Description · Needed (x)')
    expect(downloadTemplate).toHaveBeenCalledWith('GEMTEX', 't1')
    expect(downloadBlob).toHaveBeenCalledWith(expect.any(Blob), 'variables.xlsx')
  })

  it("says plainly that a template is in the data source's own layout, without calling it an error", async () => {
    getOne.mockResolvedValue(templateRequest({ fdpgFormat: false, columns: ['Variable', 'Comment'] }))

    await renderPage()

    expect(screen.getByTestId('release-template-format')).toHaveTextContent('admin.releases_ownLayout')
    expect(screen.getByTestId('release-template')).not.toHaveTextContent('admin.releases_error')
  })

  it('says a template whose file is gone is replaced, and offers nothing to download', async () => {
    getOne.mockResolvedValue(
      waveRequest({ kind: ConfigReleaseKind.Template, wave: undefined, waveFile: undefined, nextVersion: 1 }),
    )

    await renderPage()

    expect(screen.getByTestId('release-template')).toHaveTextContent('admin.releases_targetReplaced')
    expect(screen.queryByTestId('release-template-download')).not.toBeInTheDocument()
  })

  it('says the free text of page 3 may stay empty while the version does not ask for it', async () => {
    await renderPage()

    const block = screen.getByTestId('release-free-text')
    expect(block).toHaveTextContent('proposal.variables_freeTextLabel')
    expect(screen.getByTestId('release-free-text-required')).toHaveTextContent('admin.releases_freeTextOptional')
    expect(screen.queryByTestId('release-free-text-description')).not.toBeInTheDocument()
  })

  it("shows the version's own label and that the free text has to be answered", async () => {
    getOne.mockResolvedValue(
      formRequest({
        formVersion: {
          ...formVersion,
          variables: { freeTextLabel: { en: 'Which values do you need?' }, freeTextRequired: true },
        },
      }),
    )

    await renderPage()

    expect(screen.getByTestId('release-free-text-label')).toHaveTextContent('Which values do you need?')
    expect(screen.getByTestId('release-free-text-required')).toHaveTextContent('admin.releases_freeTextRequired')
  })

  it('shows the description of a Method C version, whose free text is always answered', async () => {
    getDataSource.mockResolvedValue({ key: 'DIFE', shortName: 'DIFE', variableMethod: VariableMethod.C })
    getOne.mockResolvedValue(
      formRequest({
        formVersion: {
          ...formVersion,
          variables: { methodCDescription: { en: 'Name the variables in free text.' } },
        },
      }),
    )

    await renderPage()

    expect(screen.getByTestId('release-free-text-label')).toHaveTextContent('proposal.variables_freeTextLabelC')
    expect(screen.getByTestId('release-free-text-required')).toHaveTextContent('admin.releases_freeTextRequired')
    expect(screen.getByTestId('release-free-text-description')).toHaveTextContent('Name the variables in free text.')
    // The preview beside it asks the same question (FDPG-17).
    expect(screen.getByTestId('variable-free-text')).toHaveTextContent('proposal.variables_freeTextLabelC')
    expect(screen.getByTestId('variable-free-text-description')).toHaveTextContent('Name the variables in free text.')
  })

  it('offers the way back when the request is not there', async () => {
    getOne.mockRejectedValue(httpError(404))

    await renderPage()

    expect(screen.getByTestId('release-missing')).toBeInTheDocument()
    expect(showErrorMessage).not.toHaveBeenCalled()
  })
})
