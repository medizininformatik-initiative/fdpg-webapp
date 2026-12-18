import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { fireEvent, render, screen } from '@testing-library/vue'
import ElementPlus from 'element-plus'
import { AxiosError, AxiosHeaders } from 'axios'
import DataSourceAdminHome from '@/components/DataSourceAdmin/DataSourceAdminHome.vue'

const getMine = vi.fn()
const getOne = vi.fn()
const getReadiness = vi.fn()
const getReleases = vi.fn()
const showErrorMessage = vi.fn()
const push = vi.fn()

vi.mock('@/services/data-source-config/data-source-config.service', () => ({
  DataSourceConfigService: vi.fn().mockImplementation(() => ({ getMine, getOne, getReadiness })),
}))

vi.mock('@/services/config-release/config-release.service', () => ({
  ConfigReleaseService: vi.fn().mockImplementation(() => ({ getAll: getReleases })),
}))

vi.mock('vue-router', () => ({
  useRouter: vi.fn(() => ({ push })),
}))

vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({
    t: (key: string, params?: Record<string, unknown>) => (params ? `${key} ${JSON.stringify(params)}` : key),
    locale: { value: 'en' },
  })),
}))

vi.mock('@/composables/use-notifications', () => ({
  default: vi.fn(() => ({ showErrorMessage, showSuccessMessage: vi.fn() })),
}))

const httpError = (status: number) =>
  new AxiosError('Request failed', String(status), undefined, undefined, {
    status,
    statusText: '',
    data: {},
    headers: {},
    config: { headers: new AxiosHeaders() },
  })

const RouterLinkStub = {
  props: ['to'],
  template: '<a :data-to="to.name"><slot /></a>',
}

const renderPage = async () => {
  render(DataSourceAdminHome, { global: { plugins: [ElementPlus], stubs: { RouterLink: RouterLinkStub } } })
  await flushPromises()
}

const steps = (states: Record<string, string>) => ({
  variablesNeeded: true,
  steps: Object.entries(states).map(([item, state]) => ({ item, state })),
})
const notYet = steps({
  DATA_SOURCE_ADMIN_ACCOUNT: 'DONE',
  VARIABLES_RELEASED: 'MISSING',
  FORM_VERSION_RELEASED: 'MISSING',
  ACTIVE: 'MISSING',
})

describe('DataSourceAdminHome.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    getOne.mockImplementation(async (key: string) => ({ key }))
    getReadiness.mockResolvedValue(notYet)
    getReleases.mockResolvedValue([])
  })

  it('shows the title and opens the only data source', async () => {
    getMine.mockResolvedValue([{ key: 'GEMTEX' }])
    await renderPage()

    expect(screen.getByText('sidebar.myDataSource')).toBeInTheDocument()
    expect(getOne).toHaveBeenCalledWith('GEMTEX')
    expect(screen.getByText('GEMTEX')).toBeInTheDocument()
    expect(screen.queryByTestId('data-source-admin-no-access')).not.toBeInTheDocument()
    expect(localStorage.getItem('dataSourceAdminKey')).toBe('GEMTEX')
  })

  it('offers a switch with several data sources and reopens the remembered one', async () => {
    localStorage.setItem('dataSourceAdminKey', 'RKI_PANEL')
    getMine.mockResolvedValue([{ key: 'GEMTEX' }, { key: 'RKI_PANEL' }])
    await renderPage()

    expect(screen.getByRole('combobox', { name: 'general.dataSourceYouWorkOn' })).toBeInTheDocument()
    expect(getOne).toHaveBeenCalledWith('RKI_PANEL')
  })

  it('opens the first data source when the remembered key is no longer assigned', async () => {
    localStorage.setItem('dataSourceAdminKey', 'DIFE')
    getMine.mockResolvedValue([{ key: 'GEMTEX' }, { key: 'RKI_PANEL' }])
    await renderPage()

    expect(getOne).toHaveBeenCalledWith('GEMTEX')
  })

  it('shows the empty state when the account has no data source', async () => {
    getMine.mockResolvedValue([])
    await renderPage()

    expect(screen.getByTestId('data-source-admin-no-access')).toBeInTheDocument()
    expect(screen.getByText('dashboard.noDataSourceAccessText')).toBeInTheDocument()
    expect(getOne).not.toHaveBeenCalled()
  })

  it('shows the empty state when the API refuses the data source', async () => {
    localStorage.setItem('dataSourceAdminKey', 'GEMTEX')
    getMine.mockResolvedValue([{ key: 'GEMTEX' }])
    getOne.mockRejectedValue(httpError(403))
    await renderPage()

    expect(screen.getByTestId('data-source-admin-no-access')).toBeInTheDocument()
    expect(screen.queryByTestId('data-source-admin-load-failed')).not.toBeInTheDocument()
    expect(localStorage.getItem('dataSourceAdminKey')).toBeNull()
    expect(showErrorMessage).not.toHaveBeenCalled()
  })

  it('reports an error, not missing access, when the list cannot be loaded', async () => {
    localStorage.setItem('dataSourceAdminKey', 'GEMTEX')
    getMine.mockRejectedValue(new AxiosError('Network Error', AxiosError.ERR_NETWORK))
    await renderPage()

    expect(screen.getByTestId('data-source-admin-load-failed')).toBeInTheDocument()
    expect(screen.queryByTestId('data-source-admin-no-access')).not.toBeInTheDocument()
    expect(showErrorMessage).toHaveBeenCalledWith('general.errorFetchingData')
    expect(getOne).not.toHaveBeenCalled()
    expect(localStorage.getItem('dataSourceAdminKey')).toBe('GEMTEX')
  })

  it('reports an error and keeps the remembered choice when opening the data source fails', async () => {
    localStorage.setItem('dataSourceAdminKey', 'GEMTEX')
    getMine.mockResolvedValue([{ key: 'GEMTEX' }])
    getOne.mockRejectedValue(httpError(500))
    await renderPage()

    expect(screen.getByTestId('data-source-admin-load-failed')).toBeInTheDocument()
    expect(screen.queryByTestId('data-source-admin-no-access')).not.toBeInTheDocument()
    expect(showErrorMessage).toHaveBeenCalledWith('general.errorFetchingData')
    expect(localStorage.getItem('dataSourceAdminKey')).toBe('GEMTEX')
  })
  describe('the start page of a data source (FDPG-13)', () => {
    beforeEach(() => {
      getMine.mockResolvedValue([{ key: 'GEMTEX' }])
      getOne.mockResolvedValue({
        key: 'GEMTEX',
        shortName: 'GeMTeX',
        name: { en: 'GeMTeX corpus', de: 'GeMTeX-Korpus' },
      })
    })

    it('reads the readiness and the requests waiting for Admin of the opened data source only', async () => {
      await renderPage()

      expect(getReadiness).toHaveBeenCalledWith('GEMTEX')
      expect(getReleases).toHaveBeenCalledWith({ source: 'GEMTEX', status: 'PENDING' })
      expect(screen.getByTestId('ds-home-name')).toHaveTextContent('GeMTeX corpus')
    })

    it('shows "not visible yet", every step with its state and the way to the missing ones', async () => {
      await renderPage()

      expect(screen.getByTestId('ds-home-visibility')).toHaveAttribute('data-visible', 'false')
      expect(screen.getByText('admin.dsHome_notVisible')).toBeInTheDocument()
      expect(screen.getByTestId('ds-home-step-DATA_SOURCE_ADMIN_ACCOUNT')).toHaveAttribute('data-state', 'DONE')
      expect(screen.getByTestId('ds-home-step-ACTIVE')).toHaveAttribute('data-state', 'MISSING')
      expect(screen.getByTestId('ds-home-step-FORM_VERSION_RELEASED').querySelector('a')).toHaveAttribute(
        'data-to',
        'DataSourceAdminForm',
      )
      expect(screen.getByTestId('ds-home-step-VARIABLES_RELEASED').querySelector('a')).toHaveAttribute(
        'data-to',
        'DataSourceAdminVariables',
      )
      expect(screen.getByText('admin.dsHome_activeByAdmin')).toBeInTheDocument()
    })

    it('shows "visible" once Admin has switched it on, without links to done steps', async () => {
      getReadiness.mockResolvedValue(
        steps({
          DATA_SOURCE_ADMIN_ACCOUNT: 'UNKNOWN',
          VARIABLES_RELEASED: 'DONE',
          FORM_VERSION_RELEASED: 'DONE',
          ACTIVE: 'DONE',
        }),
      )
      await renderPage()

      expect(screen.getByTestId('ds-home-visibility')).toHaveAttribute('data-visible', 'true')
      expect(screen.getByText('admin.dsHome_visibleHint {"name":"GeMTeX"}')).toBeInTheDocument()
      expect(screen.getByTestId('ds-home-step-FORM_VERSION_RELEASED').querySelector('a')).toBeNull()
      expect(screen.queryByText('admin.dsHome_activeByAdmin')).not.toBeInTheDocument()
    })

    it('offers no variables link for method C', async () => {
      getReadiness.mockResolvedValue({ ...notYet, variablesNeeded: false })
      await renderPage()

      expect(screen.getByText('(admin.registryDetail_stepNotNeededMethodC)')).toBeInTheDocument()
      expect(screen.getByTestId('ds-home-step-VARIABLES_RELEASED').querySelector('a')).toBeNull()
    })

    it('lists what waits for Admin', async () => {
      getReleases.mockResolvedValue([
        {
          _id: 'r1',
          dataSourceKey: 'GEMTEX',
          kind: 'FORM_VERSION',
          nextVersion: 2,
          requestedAt: '2026-12-16T10:00:00Z',
        },
        {
          _id: 'r2',
          dataSourceKey: 'GEMTEX',
          kind: 'WAVE_FILE',
          wave: 'W1',
          targetVersion: '1.0',
          requestedAt: '2026-12-16T11:00:00Z',
        },
      ])
      await renderPage()

      expect(screen.getAllByTestId('ds-home-waiting-item')).toHaveLength(2)
      expect(screen.getByText(/^admin\.releases_title .*"version":2/)).toBeInTheDocument()
      expect(screen.getByText(/^admin\.releases_titleWave .*"version":"1\.0"/)).toBeInTheDocument()
      expect(screen.queryByTestId('ds-home-nothing-waiting')).not.toBeInTheDocument()
    })

    it('says when nothing waits for Admin', async () => {
      await renderPage()

      expect(screen.getByTestId('ds-home-nothing-waiting')).toHaveTextContent('admin.releases_nothingWaiting')
    })

    it('says so when Admin has not created the data source yet', async () => {
      getOne.mockResolvedValue({ key: 'GEMTEX' })
      getReadiness.mockRejectedValue(httpError(404))
      await renderPage()

      expect(screen.getByTestId('ds-home-no-record')).toBeInTheDocument()
      expect(screen.getByTestId('ds-home-visibility')).toHaveAttribute('data-visible', 'false')
      expect(showErrorMessage).not.toHaveBeenCalled()
    })

    it('reports a readiness or request list that cannot be read in place, and keeps the page', async () => {
      getReadiness.mockRejectedValue(httpError(500))
      getReleases.mockRejectedValue(httpError(500))
      await renderPage()

      expect(screen.getByTestId('ds-home-readiness-failed')).toBeInTheDocument()
      expect(screen.getByTestId('ds-home-waiting-failed')).toBeInTheDocument()
      expect(screen.queryByTestId('data-source-admin-load-failed')).not.toBeInTheDocument()
      expect(localStorage.getItem('dataSourceAdminKey')).toBe('GEMTEX')
    })

    it('opens the form editor, the variables and the data holders', async () => {
      await renderPage()

      await fireEvent.click(screen.getByTestId('ds-home-form'))
      await fireEvent.click(screen.getByTestId('ds-home-variables'))
      await fireEvent.click(screen.getByTestId('ds-home-holders'))
      expect(push.mock.calls.map(([to]) => to.name)).toEqual([
        'DataSourceAdminForm',
        'DataSourceAdminVariables',
        'DataSourceAdminHolders',
      ])
    })

    it('shows nothing of a data source the API refuses', async () => {
      getOne.mockRejectedValue(httpError(403))
      await renderPage()

      expect(screen.queryByTestId('ds-home-status')).not.toBeInTheDocument()
      expect(getReadiness).not.toHaveBeenCalled()
      expect(getReleases).not.toHaveBeenCalled()
    })
  })
})
