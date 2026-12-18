import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { fireEvent, render, screen } from '@testing-library/vue'
import ElementPlus from 'element-plus'
import { AxiosError, AxiosHeaders } from 'axios'
import { ref } from 'vue'
import AdminRecords from '@/pages/Admin/AdminRecords.vue'
import { DataHolderSource } from '@/types/data-holder.types'
import { DataSourceConfigStatus, VariableMethod } from '@/types/data-source-config.types'
import { DataSourceOrigin, DataSourceStatus, Language, type IDataSource } from '@/types/data-source.types'
import { RouteName } from '@/types/route-name.enum'

const searchOverview = vi.fn()
const getSyncStatus = vi.fn()
const triggerSync = vi.fn()
const updateStatus = vi.fn()
const getAll = vi.fn()
const getMine = vi.fn()
const push = vi.fn()
const showErrorMessage = vi.fn()

vi.mock('@/services/data-source/data-source.service', () => ({
  DataSourceService: vi.fn().mockImplementation(() => ({ searchOverview, getSyncStatus, triggerSync, updateStatus })),
}))
vi.mock('@/services/data-holder/data-holder.service', () => ({
  DataHolderService: vi.fn().mockImplementation(() => ({ getAll, create: vi.fn() })),
}))
vi.mock('@/services/data-source-config/data-source-config.service', () => ({
  DataSourceConfigService: vi.fn().mockImplementation(() => ({ getMine })),
}))
vi.mock('vue-router', () => ({ useRouter: vi.fn(() => ({ push })) }))
vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({ t: (key: string) => key, locale: ref('en') })),
}))
vi.mock('@/composables/use-notifications', () => ({
  default: vi.fn(() => ({ showErrorMessage, showSuccessMessage: vi.fn() })),
}))

const record = (externalIdentifier: string, extra: Partial<IDataSource> = {}): IDataSource => ({
  _id: externalIdentifier,
  externalIdentifier,
  origin: DataSourceOrigin.NFDI4HEALTH,
  titles: [{ language: Language.EN, value: `Title ${externalIdentifier}` }],
  descriptions: [],
  collection: 'Studies',
  classification: 'Study',
  status: DataSourceStatus.APPROVED,
  active: false,
  createdAt: new Date(),
  updatedAt: new Date(),
  dataHolderIds: ['h1'],
  ...extra,
})

const page = (data: IDataSource[]) => ({ data, total: data.length, page: 1, pageSize: 20, totalPages: 1 })

const httpError = (status: number) =>
  new AxiosError('Request failed', String(status), undefined, undefined, {
    status,
    statusText: '',
    data: {},
    headers: {},
    config: { headers: new AxiosHeaders() },
  })

const dialogStub = {
  props: ['title', 'modelValue'],
  template: '<div v-if="modelValue"><h3>{{ title }}</h3><slot /><slot name="footer" /></div>',
}

const renderPage = async () => {
  render(AdminRecords, {
    global: {
      plugins: [ElementPlus],
      stubs: { ElDialog: dialogStub, RouterLink: { props: ['to'], template: '<a><slot /></a>' } },
    },
  })
  await flushPromises()
}

describe('AdminRecords.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getSyncStatus.mockResolvedValue({ isAnyRunning: false, sources: [] })
    getAll.mockResolvedValue([
      {
        _id: 'h1',
        name: { en: 'Charité' },
        source: DataHolderSource.Manual,
        usedBy: { dataSourceKeys: [], hubRecords: [] },
      },
    ])
    getMine.mockResolvedValue([
      {
        key: 'GEMTEX',
        hubExternalIdentifier: 'nfdi4health-200',
        status: DataSourceConfigStatus.InSetup,
        variableMethod: VariableMethod.A,
      },
    ])
    searchOverview.mockResolvedValue(
      page([
        record('nfdi4health-100', { status: DataSourceStatus.PENDING, dataHolderIds: undefined }),
        record('nfdi4health-200'),
        record('nfdi4health-300'),
        record('nfdi4health-400', { withdrawnAt: '2026-12-09T00:00:00Z' }),
        record('nfdi4health-29863'),
      ]),
    )
  })

  it('offers the right action for each record', async () => {
    await renderPage()

    // pending: approve; approved with a data source: its key; approved without one: create
    expect(screen.getByTestId('approve-nfdi4health-100')).toBeInTheDocument()
    expect(screen.queryByTestId('approve-nfdi4health-300')).not.toBeInTheDocument()
    expect(screen.getByText('GEMTEX')).toBeInTheDocument()
    expect(screen.queryByTestId('create-data-source-nfdi4health-200')).not.toBeInTheDocument()
    expect(screen.getByTestId('create-data-source-nfdi4health-300')).toBeInTheDocument()

    // withdrawn: marked, no data source can be made; MII: never a data source
    expect(screen.getByTestId('withdrawn-nfdi4health-400')).toBeInTheDocument()
    expect(screen.queryByTestId('create-data-source-nfdi4health-400')).not.toBeInTheDocument()
    expect(screen.queryByTestId('create-data-source-nfdi4health-29863')).not.toBeInTheDocument()
    expect(screen.getByText('admin.records_recordOfMii')).toBeInTheDocument()

    // the chosen data holders by name
    expect(screen.getAllByText('Charité').length).toBeGreaterThan(0)
  })

  it('offers no "Approve" for the pending record of MII (N2)', async () => {
    searchOverview.mockResolvedValue(
      page([
        record('nfdi4health-29863', { status: DataSourceStatus.PENDING, dataHolderIds: undefined }),
        record('nfdi4health-100', { status: DataSourceStatus.PENDING, dataHolderIds: undefined }),
      ]),
    )
    await renderPage()

    expect(screen.queryByTestId('approve-nfdi4health-29863')).not.toBeInTheDocument()
    expect(screen.getByTestId('approve-nfdi4health-100')).toBeInTheDocument()
  })

  it('opens "New data source" with the record chosen', async () => {
    await renderPage()

    await fireEvent.click(screen.getByTestId('create-data-source-nfdi4health-300'))

    expect(push).toHaveBeenCalledWith({ name: RouteName.AdminRegistryNew, query: { hub: 'nfdi4health-300' } })
  })

  it('opens the approval, which needs a data holder before it can approve', async () => {
    updateStatus.mockResolvedValue(undefined)
    await renderPage()

    await fireEvent.click(screen.getByTestId('approve-nfdi4health-100'))
    await flushPromises()
    expect(screen.getByText('admin.records_approveTitle')).toBeInTheDocument()

    // no contributor in the list yet: Admin must choose a data holder first
    expect(screen.getByTestId('approve-and-create')).toBeDisabled()
  })

  it('starts a synchronisation and shows that it runs', async () => {
    triggerSync.mockResolvedValue({ message: 'started', startedAt: new Date() })
    await renderPage()

    await fireEvent.click(screen.getByTestId('records-sync'))
    await flushPromises()

    expect(triggerSync).toHaveBeenCalled()
    expect(screen.getByText('general.syncInProgress')).toBeInTheDocument()
  })

  it('says when the synchronisation could not start', async () => {
    triggerSync.mockRejectedValue(httpError(500))
    await renderPage()

    await fireEvent.click(screen.getByTestId('records-sync'))
    await flushPromises()

    expect(showErrorMessage).toHaveBeenCalledWith('admin.records_syncFailed')
  })

  it('asks the API with the search text after a pause', async () => {
    vi.useFakeTimers()
    try {
      await renderPage()
      searchOverview.mockClear()

      await fireEvent.update(screen.getByTestId('records-search'), 'diabetes (')
      vi.advanceTimersByTime(600)
      await flushPromises()

      expect(searchOverview).toHaveBeenCalledWith(expect.objectContaining({ query: 'diabetes (', page: 1 }))
    } finally {
      vi.useRealTimers()
    }
  })
})
