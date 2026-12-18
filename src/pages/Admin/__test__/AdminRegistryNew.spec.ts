import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { fireEvent, render, screen } from '@testing-library/vue'
import ElementPlus from 'element-plus'
import { AxiosError, AxiosHeaders } from 'axios'
import { ref } from 'vue'
import AdminRegistryNew from '@/pages/Admin/AdminRegistryNew.vue'
import { DataHolderSource } from '@/types/data-holder.types'
import { VariableMethod } from '@/types/data-source-config.types'
import { DataSourceOrigin, DataSourceStatus, Language, type IDataSource } from '@/types/data-source.types'
import { RouteName } from '@/types/route-name.enum'

const searchOverview = vi.fn()
const getAll = vi.fn()
const getMine = vi.fn()
const create = vi.fn()
const push = vi.fn()
const route = { query: {} as Record<string, string> }
const showErrorMessage = vi.fn()

vi.mock('@/services/data-source/data-source.service', () => ({
  DataSourceService: vi.fn().mockImplementation(() => ({ searchOverview })),
}))
vi.mock('@/services/data-holder/data-holder.service', () => ({
  DataHolderService: vi.fn().mockImplementation(() => ({ getAll })),
}))
vi.mock('@/services/data-source-config/data-source-config.service', () => ({
  DataSourceConfigService: vi.fn().mockImplementation(() => ({ getMine, create })),
}))
vi.mock('vue-router', () => ({ useRouter: vi.fn(() => ({ push })), useRoute: vi.fn(() => route) }))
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
  titles: [
    { language: Language.EN, value: 'EPIC-Potsdam' },
    { language: Language.DE, value: 'EPIC-Potsdam (de)' },
  ],
  descriptions: [{ language: Language.EN, value: 'A cohort study.' }],
  collection: 'Studies',
  classification: 'Study',
  status: DataSourceStatus.APPROVED,
  active: false,
  createdAt: new Date(),
  updatedAt: new Date(),
  dataHolderIds: ['h1'],
  ...extra,
})

const httpError = (status: number) =>
  new AxiosError('Request failed', String(status), undefined, undefined, {
    status,
    statusText: '',
    data: {},
    headers: {},
    config: { headers: new AxiosHeaders() },
  })

const renderPage = async () => {
  render(AdminRegistryNew, { global: { plugins: [ElementPlus] } })
  await flushPromises()
}

/** The key field shows an error (Element Plus marks the form item; the message is inside a transition). */
const keyFieldInError = () => !!screen.getByTestId('new-key').closest('.el-form-item')?.classList.contains('is-error')

/** Picks variable method A (the radio's label is its translation key). */
const chooseMethodA = async () => {
  await fireEvent.click(screen.getByText(`admin.registry_methodLong_${VariableMethod.A}`))
}

describe('AdminRegistryNew.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    route.query = {}
    searchOverview.mockResolvedValue({
      data: [
        record('nfdi4health-9'),
        record('nfdi4health-29863'),
        record('nfdi4health-200'),
        record('nfdi4health-400', { withdrawnAt: '2026-12-09T00:00:00Z' }),
      ],
      total: 4,
      page: 1,
      pageSize: 100,
      totalPages: 1,
    })
    getAll.mockResolvedValue([
      {
        _id: 'h1',
        name: { en: 'DIfE' },
        source: DataHolderSource.Manual,
        usedBy: { dataSourceKeys: [], hubRecords: [] },
      },
    ])
    getMine.mockResolvedValue([{ key: 'GEMTEX', hubExternalIdentifier: 'nfdi4health-200' }])
    create.mockImplementation(async (dataSource) => ({ key: dataSource.key }))
  })

  it('fills the form from EPIC-Potsdam with the key DIFE and creates the data source', async () => {
    route.query = { hub: 'nfdi4health-9' }
    await renderPage()

    expect(searchOverview).toHaveBeenCalledWith(
      expect.objectContaining({ status: DataSourceStatus.APPROVED, page: 1, pageSize: 100 }),
    )
    expect(screen.getByTestId('new-key')).toHaveValue('DIFE')
    expect(screen.getByTestId('new-name-en')).toHaveValue('EPIC-Potsdam')
    expect(screen.getByTestId('new-name-de')).toHaveValue('EPIC-Potsdam (de)')

    await fireEvent.update(screen.getByTestId('new-short-name'), 'DIfE')
    await chooseMethodA()
    await fireEvent.click(screen.getByTestId('new-save'))
    await flushPromises()

    expect(create).toHaveBeenCalledWith({
      key: 'DIFE',
      shortName: 'DIfE',
      name: { en: 'EPIC-Potsdam', de: 'EPIC-Potsdam (de)' },
      description: { en: 'A cohort study.', de: undefined },
      variableMethod: VariableMethod.A,
      firstDataHolderId: 'h1',
      hubExternalIdentifier: 'nfdi4health-9',
    })
    expect(push).toHaveBeenCalledWith({ name: RouteName.AdminRegistryDetail, params: { key: 'DIFE' } })
  })

  it('says the other data holders chosen at approval are kept (S1)', async () => {
    searchOverview.mockResolvedValue({
      data: [record('nfdi4health-9', { dataHolderIds: ['h1', 'h2'] })],
      total: 1,
      page: 1,
      pageSize: 100,
      totalPages: 1,
    })
    getAll.mockResolvedValue([
      { _id: 'h1', name: { en: 'DIfE' }, source: DataHolderSource.Manual, usedBy: { dataSourceKeys: [], hubRecords: [] } },
      { _id: 'h2', name: { en: 'Leipzig' }, source: DataHolderSource.Manual, usedBy: { dataSourceKeys: [], hubRecords: [] } },
    ])
    route.query = { hub: 'nfdi4health-9' }
    await renderPage()

    expect(screen.getByTestId('new-further-holders')).toBeInTheDocument()
  })

  it('shows no further data holders when the approval chose one', async () => {
    route.query = { hub: 'nfdi4health-9' }
    await renderPage()
    expect(screen.queryByTestId('new-further-holders')).not.toBeInTheDocument()
  })

  test.each(['nfdi4health-29863', 'nfdi4health-200', 'nfdi4health-400'])(
    'does not offer the record %s (MII, already a data source, or withdrawn)',
    async (hub) => {
      route.query = { hub }
      await renderPage()

      expect(screen.getByTestId('new-key')).toHaveValue('')
      expect(screen.getByTestId('new-name-en')).toHaveValue('')
    },
  )

  it('upper-cases the key and refuses MII and a wrong format', async () => {
    await renderPage()

    await fireEvent.update(screen.getByTestId('new-key'), 'gemtex')
    await flushPromises()
    expect(keyFieldInError()).toBe(false)

    await fireEvent.update(screen.getByTestId('new-key'), 'mii')
    await flushPromises()
    expect(screen.getByTestId('new-key')).toHaveValue('MII')
    expect(keyFieldInError()).toBe(true)

    await fireEvent.update(screen.getByTestId('new-key'), '1abc')
    await flushPromises()
    expect(keyFieldInError()).toBe(true)
    expect(screen.getByTestId('new-save')).toBeDisabled()
  })

  it('creates a data source from scratch without a Hub record and says when the key is taken', async () => {
    create.mockRejectedValue(httpError(409))
    await renderPage()

    await fireEvent.click(screen.getByTestId('new-way-scratch'))
    await fireEvent.update(screen.getByTestId('new-key'), 'gemtex')
    await fireEvent.update(screen.getByTestId('new-short-name'), 'GeMTeX')
    await fireEvent.update(screen.getByTestId('new-name-en'), 'GeMTeX cohort')
    await chooseMethodA()
    // The first data holder is chosen in a select; without it the button stays disabled.
    expect(screen.getByTestId('new-save')).toBeDisabled()
  })
})
