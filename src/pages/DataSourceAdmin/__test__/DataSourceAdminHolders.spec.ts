import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { render, screen } from '@testing-library/vue'
import ElementPlus from 'element-plus'
import DataSourceAdminHolders from '@/pages/DataSourceAdmin/DataSourceAdminHolders.vue'

const getMine = vi.fn()

vi.mock('@/services/data-source-config/data-source-config.service', () => ({
  DataSourceConfigService: vi.fn().mockImplementation(() => ({ getMine })),
}))
vi.mock('vue-i18n', () => ({ useI18n: vi.fn(() => ({ t: (key: string) => key })) }))

const managerStub = { props: ['dataSourceKey'], template: '<div data-testid="manager">{{ dataSourceKey }}</div>' }

const renderPage = async () => {
  render(DataSourceAdminHolders, {
    global: { plugins: [ElementPlus], stubs: { DataSourceHolderManager: managerStub } },
  })
  await flushPromises()
}

describe('DataSourceAdminHolders.vue (FDPG-57)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
  })

  it('opens the data holders of the chosen data source', async () => {
    getMine.mockResolvedValue([{ key: 'RKI_PANEL', shortName: 'RKI Panel' }, { key: 'GEMTEX', shortName: 'GeMTeX' }])
    localStorage.setItem('dataSourceAdminKey', 'GEMTEX')
    await renderPage()
    expect(screen.getByTestId('manager')).toHaveTextContent('GEMTEX')
  })

  it('says so while Admin has not created the data source', async () => {
    getMine.mockResolvedValue([{ key: 'GEMTEX' }])
    await renderPage()
    expect(screen.queryByTestId('manager')).not.toBeInTheDocument()
    expect(screen.getByTestId('data-source-admin-holders-empty')).toHaveTextContent('admin.dsHolders_noDataSourceYet')
  })

  it('says so when the API cannot be asked', async () => {
    getMine.mockRejectedValue(new Error('down'))
    await renderPage()
    expect(screen.getByTestId('data-source-admin-holders-empty')).toHaveTextContent('general.errorFetchingData')
  })
})
