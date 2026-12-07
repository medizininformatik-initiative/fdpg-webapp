import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { render, screen } from '@testing-library/vue'
import ElementPlus from 'element-plus'
import { AxiosError, AxiosHeaders } from 'axios'
import DataSourceAdminHome from '@/components/DataSourceAdmin/DataSourceAdminHome.vue'

const getMine = vi.fn()
const getOne = vi.fn()
const showErrorMessage = vi.fn()

vi.mock('@/services/data-source-config/data-source-config.service', () => ({
  DataSourceConfigService: vi.fn().mockImplementation(() => ({ getMine, getOne })),
}))

vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({ t: (key: string) => key })),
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

const renderPage = async () => {
  render(DataSourceAdminHome, { global: { plugins: [ElementPlus] } })
  await flushPromises()
}

describe('DataSourceAdminHome.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    getOne.mockImplementation(async (key: string) => ({ key }))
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
})
