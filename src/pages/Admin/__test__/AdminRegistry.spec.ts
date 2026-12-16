import AdminRegistry from '@/pages/Admin/AdminRegistry.vue'
import { DataHolderSource, type IDataHolder } from '@/types/data-holder.types'
import { DataSourceConfigStatus, VariableMethod, type IDataSourceConfig } from '@/types/data-source-config.types'
import { render, screen, within } from '@testing-library/vue'
import { flushPromises } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getMine = vi.fn()
const getAll = vi.fn()
const showErrorMessage = vi.fn()

vi.mock('@/services/data-source-config/data-source-config.service', () => ({
  DataSourceConfigService: vi.fn().mockImplementation(() => ({ getMine })),
}))
vi.mock('@/services/data-holder/data-holder.service', () => ({
  DataHolderService: vi.fn().mockImplementation(() => ({ getAll })),
}))
vi.mock('vue-router', () => ({ useRouter: vi.fn(() => ({ push: vi.fn() })) }))
// The texts come from the sheet, so the screen shows its keys; the values a key fills in are kept.
vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({
    t: (key: string, params?: Record<string, unknown>) => (params ? `${key} ${Object.values(params).join(' ')}` : key),
    locale: ref('de'),
  })),
}))
vi.mock('@/composables/use-notifications', () => ({
  default: vi.fn(() => ({ showErrorMessage, showSuccessMessage: vi.fn() })),
}))

const holder = (id: string, en: string, de?: string): IDataHolder => ({
  _id: id,
  name: { en, ...(de ? { de } : {}) },
  source: DataHolderSource.Manual,
  usedBy: { dataSourceKeys: [], hubRecords: [] },
})

const dataSource = (key: string, extra: Partial<IDataSourceConfig> = {}): IDataSourceConfig => ({
  key,
  shortName: key,
  name: { en: `${key} cohort` },
  variableMethod: VariableMethod.A,
  firstDataHolderId: 'h1',
  dataHolderIds: ['h1'],
  status: DataSourceConfigStatus.InSetup,
  ...extra,
})

const renderPage = async () => {
  render(AdminRegistry, { global: { plugins: [ElementPlus], stubs: { RouterLink: { template: '<a><slot /></a>' } } } })
  await flushPromises()
}

const holdersCell = (key: string) => screen.getByTestId(`registry-holders-${key}`)

describe('AdminRegistry.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    getAll.mockResolvedValue([
      holder('h1', 'Charité', 'Charité Berlin'),
      holder('h2', 'Leipzig University Hospital'),
      holder('h3', 'Heidelberg University Hospital', 'Universitätsklinikum Heidelberg'),
      holder('h4', 'Mainz University Medicine'),
    ])
  })

  it('shows the data-holder column after the Hub record column', async () => {
    getMine.mockResolvedValue([dataSource('GEMTEX')])
    await renderPage()

    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent?.trim())
    expect(headers).toEqual([
      'admin.registry_key',
      'admin.registry_shortName',
      'admin.registry_name',
      'admin.registry_method',
      'admin.registry_hubRecord',
      'admin.registry_dataHolders',
      'general.status',
    ])
  })

  it('shows the one data holder by its name in the current language', async () => {
    getMine.mockResolvedValue([dataSource('GEMTEX')])
    await renderPage()

    const cell = holdersCell('GEMTEX')
    expect(
      within(cell)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Charité Berlin'])
    expect(cell.getAttribute('title')).toBe('Charité Berlin')
  })

  it('shows two data holders, the first one first, each once', async () => {
    getMine.mockResolvedValue([dataSource('GEMTEX', { firstDataHolderId: 'h2', dataHolderIds: ['h1', 'h2'] })])
    await renderPage()

    expect(
      within(holdersCell('GEMTEX'))
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Leipzig University Hospital', 'Charité Berlin'])
    expect(screen.queryByText(/admin.registry_moreDataHolders/)).toBeNull()
  })

  it('shows two names and a count for more, with every name in the tooltip', async () => {
    getMine.mockResolvedValue([dataSource('GEMTEX', { dataHolderIds: ['h1', 'h2', 'h3', 'h4'] })])
    await renderPage()

    const cell = holdersCell('GEMTEX')
    expect(
      within(cell)
        .getAllByRole('listitem')
        .map((item) => item.textContent?.trim()),
    ).toEqual(['Charité Berlin', 'Leipzig University Hospital', 'admin.registry_moreDataHolders 2'])
    expect(cell.getAttribute('title')).toBe(
      'Charité Berlin, Leipzig University Hospital, Universitätsklinikum Heidelberg, Mainz University Medicine',
    )
  })

  it('says so when a data source has no data holder', async () => {
    getMine.mockResolvedValue([dataSource('GEMTEX', { firstDataHolderId: undefined, dataHolderIds: [] })])
    await renderPage()

    expect(holdersCell('GEMTEX').textContent?.trim()).toBe('admin.registry_noDataHolder')
  })

  it('reads the data holders of each row on its own', async () => {
    getMine.mockResolvedValue([
      dataSource('GEMTEX', { dataHolderIds: ['h1', 'h3'] }),
      dataSource('NAKO', { firstDataHolderId: 'h4', dataHolderIds: ['h4'] }),
    ])
    await renderPage()

    expect(holdersCell('GEMTEX').getAttribute('title')).toBe('Charité Berlin, Universitätsklinikum Heidelberg')
    expect(holdersCell('NAKO').getAttribute('title')).toBe('Mainz University Medicine')
  })

  it('shows the id of a data holder the list does not hold', async () => {
    getMine.mockResolvedValue([dataSource('GEMTEX', { dataHolderIds: ['h1', 'gone'] })])
    await renderPage()

    expect(holdersCell('GEMTEX').getAttribute('title')).toBe('Charité Berlin, gone')
  })

  it('still lists the data sources, with ids, when the data-holder list fails', async () => {
    getAll.mockRejectedValue(new Error('down'))
    getMine.mockResolvedValue([dataSource('GEMTEX')])
    await renderPage()

    expect(screen.getByText('GEMTEX cohort')).toBeTruthy()
    expect(holdersCell('GEMTEX').getAttribute('title')).toBe('h1')
    expect(showErrorMessage).toHaveBeenCalledTimes(1)
    expect(showErrorMessage).toHaveBeenCalledWith('general.errorFetchingData')
  })

  it('shows one error message when the data sources fail to load', async () => {
    getMine.mockRejectedValue(new Error('down'))
    getAll.mockRejectedValue(new Error('down'))
    await renderPage()

    expect(screen.getByText('admin.registry_empty')).toBeTruthy()
    expect(showErrorMessage).toHaveBeenCalledTimes(1)
  })
})
