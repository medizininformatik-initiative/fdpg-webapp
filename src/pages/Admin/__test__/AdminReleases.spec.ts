import AdminReleases from '@/pages/Admin/AdminReleases.vue'
import { ConfigReleaseKind, ConfigReleaseStatus, type IConfigRelease } from '@/types/config-release.types'
import { DataSourceConfigStatus, VariableMethod, type IDataSourceConfig } from '@/types/data-source-config.types'
import { RouteName } from '@/types/route-name.enum'
import { fireEvent, render, screen } from '@testing-library/vue'
import { flushPromises } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getAll = vi.fn()
const getOne = vi.fn()
const getBasicFields = vi.fn()
const getVersion = vi.fn()
const getMine = vi.fn()
const push = vi.fn()
const showErrorMessage = vi.fn()

vi.mock('@/services/config-release/config-release.service', () => ({
  ConfigReleaseService: vi.fn().mockImplementation(() => ({ getAll, getOne })),
}))
vi.mock('@/services/form-definition/form-definition.service', () => ({
  FormDefinitionService: vi.fn().mockImplementation(() => ({ getBasicFields, getVersion })),
}))
const compareFormVersions = vi.fn()
vi.mock('@/utils/form-version-changes', () => ({
  compareFormVersions: (...args: unknown[]) => compareFormVersions(...args),
}))
vi.mock('@/services/data-source-config/data-source-config.service', () => ({
  DataSourceConfigService: vi.fn().mockImplementation(() => ({ getMine })),
}))
vi.mock('vue-router', () => ({ useRouter: vi.fn(() => ({ push })) }))
// The texts come with the final pass, so the screens show their keys. The values a key fills in are kept,
// because a reviewer has to see who asked and what changed.
vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({
    t: (key: string, params?: Record<string, unknown>) => (params ? `${key} ${Object.values(params).join(' ')}` : key),
    locale: ref('en'),
  })),
}))
vi.mock('@/composables/use-notifications', () => ({
  default: vi.fn(() => ({ showErrorMessage, showSuccessMessage: vi.fn() })),
}))

const dataSources: IDataSourceConfig[] = [
  {
    key: 'GEMTEX',
    shortName: 'GeMTeX',
    variableMethod: VariableMethod.A,
    status: DataSourceConfigStatus.InSetup,
  },
  { key: 'RKI_PANEL', shortName: 'RKI Panel', variableMethod: VariableMethod.B },
]

const pendingForm: IConfigRelease = {
  _id: 'r1',
  dataSourceKey: 'GEMTEX',
  kind: ConfigReleaseKind.FormVersion,
  targetId: 'f1',
  status: ConfigReleaseStatus.Pending,
  changeNote: { en: 'A new question on page 6' },
  requestedBy: 'dsadmin-gemtex',
  requestedAt: '2026-12-12T08:00:00Z',
  nextVersion: 4,
}

const blockedWaveFile: IConfigRelease = {
  _id: 'r2',
  dataSourceKey: 'RKI_PANEL',
  kind: ConfigReleaseKind.WaveFile,
  targetId: 'w1',
  wave: '2024',
  status: ConfigReleaseStatus.Pending,
  requestedBy: 'dsadmin-rki',
  requestedAt: '2026-12-13T08:00:00Z',
  targetVersion: '1.1',
  targetName: 'panel-2024.json',
  targetVariables: 576,
  blocked: true,
}

const released: IConfigRelease = {
  _id: 'r3',
  dataSourceKey: 'GEMTEX',
  kind: ConfigReleaseKind.FormVersion,
  targetId: 'f0',
  status: ConfigReleaseStatus.Released,
  requestedBy: 'dsadmin-gemtex',
  requestedAt: '2026-12-01T08:00:00Z',
  decidedBy: 'admin-fdpg',
  decidedAt: '2026-12-02T09:00:00Z',
  releasedVersion: 3,
}

const sentBack: IConfigRelease = {
  _id: 'r4',
  dataSourceKey: 'RKI_PANEL',
  kind: ConfigReleaseKind.WaveFile,
  targetId: 'w0',
  wave: '2024',
  status: ConfigReleaseStatus.SentBack,
  requestedBy: 'dsadmin-rki',
  requestedAt: '2026-12-03T08:00:00Z',
  decidedBy: 'admin-fdpg',
  decidedAt: '2026-12-04T09:00:00Z',
  sendBackReason: 'Die Welle fehlt',
  targetMissing: true,
}

const renderPage = async () => {
  render(AdminReleases, { global: { plugins: [ElementPlus] } })
  await flushPromises()
}

describe('AdminReleases.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getMine.mockResolvedValue(dataSources)
    getAll.mockResolvedValue([pendingForm, blockedWaveFile, released, sentBack])
  })

  it('splits what waits from what was decided and names the data source', async () => {
    await renderPage()

    const waiting = screen.getByTestId('releases-waiting')
    expect(waiting).toHaveTextContent('GeMTeX')
    expect(waiting).toHaveTextContent('A new question on page 6')
    expect(waiting).not.toHaveTextContent('admin.releases_status_RELEASED')

    const history = screen.getByTestId('releases-history')
    expect(history).toHaveTextContent('admin.releases_status_RELEASED')
    expect(history).toHaveTextContent('admin.releases_status_SENT_BACK')
    expect(history).toHaveTextContent('Die Welle fehlt')
    expect(history).toHaveTextContent('admin-fdpg')
  })

  it('names the requester and the deciding Admin instead of their user ids (S11)', async () => {
    getAll.mockResolvedValue([
      { ...pendingForm, requestedByName: 'Dana Source' },
      { ...released, requestedByName: 'Dana Source', decidedByName: 'Ada Admin' },
    ])

    await renderPage()

    expect(screen.getByTestId('releases-waiting')).toHaveTextContent('Dana Source')
    expect(screen.getByTestId('releases-waiting')).not.toHaveTextContent('dsadmin-gemtex')
    expect(screen.getByTestId('releases-history')).toHaveTextContent('Ada Admin')
    expect(screen.getByTestId('releases-history')).not.toHaveTextContent('admin-fdpg')
  })

  it('marks a wave file whose check failed as blocked and shows its file', async () => {
    await renderPage()

    expect(screen.getAllByTestId('release-blocked')[0]).toHaveTextContent('admin.releases_blocked')
    expect(screen.getByTestId('releases-waiting')).toHaveTextContent('panel-2024.json')
  })

  it('marks a waiting form version whose document is gone as replaced', async () => {
    getAll.mockResolvedValue([{ ...pendingForm, targetMissing: true }])

    await renderPage()

    expect(screen.getByTestId('releases-waiting')).toHaveTextContent('admin.releases_targetReplaced')
  })

  it('keeps the version a sent-back form version would have got in its title (feedback 2, point 2)', async () => {
    const formSentBack = { ...released, _id: 'r5', status: ConfigReleaseStatus.SentBack, releasedVersion: undefined }
    getAll.mockResolvedValue([{ ...formSentBack, sentBackVersion: 1 }])

    await renderPage()

    const history = screen.getByTestId('releases-history')
    expect(history).toHaveTextContent('admin.releases_title')
    expect(history).toHaveTextContent(/admin\.releases_title GeMTeX admin\.releases_kind_FORM_VERSION 1/)
    expect(history).not.toHaveTextContent('?')
  })

  it('leaves the number out of a form version sent back before the API kept it', async () => {
    getAll.mockResolvedValue([{ ...released, status: ConfigReleaseStatus.SentBack, releasedVersion: undefined }])

    await renderPage()

    const history = screen.getByTestId('releases-history')
    expect(history).toHaveTextContent('admin.releases_titleNoVersion')
    expect(history).not.toHaveTextContent('?')
  })

  it('opens the review of a request', async () => {
    await renderPage()

    await fireEvent.click(screen.getAllByTestId('release-review')[0])

    expect(push).toHaveBeenCalledWith({ name: RouteName.AdminReleaseDetail, params: { id: 'r1' } })
  })

  it('says so when the requests cannot be read', async () => {
    getAll.mockRejectedValue(new Error('down'))

    await renderPage()

    expect(showErrorMessage).toHaveBeenCalledWith('general.errorFetchingData')
  })

  describe('the number of changes of a waiting form version (18 December 2026)', () => {
    it('counts them as the "Changes" tab does, against the version before', async () => {
      const catalogue = [{ key: 'projectUser' }]
      const base = { version: 3 }
      const requested = { version: 4 }
      getAll.mockResolvedValue([pendingForm])
      getBasicFields.mockResolvedValue(catalogue)
      getVersion.mockResolvedValue(base)
      getOne.mockResolvedValue({ ...pendingForm, formVersion: requested })
      compareFormVersions.mockReturnValue([{}, {}, {}, {}, {}])
      await renderPage()

      expect(getVersion).toHaveBeenCalledWith('GEMTEX', 3)
      expect(compareFormVersions).toHaveBeenCalledWith(base, requested, catalogue, 'en')
      expect(screen.getByTestId('release-change-count-r1')).toHaveTextContent('admin.releases_changeCount 5')
    })

    it('says "first version" for version 1, and keeps "-" when the count cannot be read', async () => {
      getAll.mockResolvedValue([
        { ...pendingForm, _id: 'first', nextVersion: 1 },
        { ...pendingForm, _id: 'unread' },
      ])
      getBasicFields.mockResolvedValue([])
      getOne.mockRejectedValue(new Error('offline'))
      getVersion.mockResolvedValue({})
      await renderPage()

      expect(screen.getByTestId('release-change-count-first')).toHaveTextContent('admin.releases_firstVersion')
      expect(screen.queryByTestId('release-change-count-unread')).not.toBeInTheDocument()
      expect(showErrorMessage).not.toHaveBeenCalled()
    })
  })
})
