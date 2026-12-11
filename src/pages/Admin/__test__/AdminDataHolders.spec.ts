import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { fireEvent, render, screen } from '@testing-library/vue'
import ElementPlus, { ElMessageBox } from 'element-plus'
import { AxiosError, AxiosHeaders } from 'axios'
import { ref } from 'vue'
import AdminDataHolders from '@/pages/Admin/AdminDataHolders.vue'
import { DataHolderSource, type IDataHolder } from '@/types/data-holder.types'

const getAll = vi.fn()
const create = vi.fn()
const remove = vi.fn()
const showErrorMessage = vi.fn()

vi.mock('@/services/data-holder/data-holder.service', () => ({
  DataHolderService: vi.fn().mockImplementation(() => ({ getAll, create, remove })),
}))
vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({ t: (key: string) => key, locale: ref('en') })),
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

const holders: IDataHolder[] = [
  {
    _id: 'h1',
    name: { en: 'Charité', de: 'Charité' },
    source: DataHolderSource.HubContributor,
    hubExternalIdentifier: 'nfdi4health-100',
    createdAt: '2026-12-09T10:00:00Z',
    usedBy: { dataSourceKeys: ['GEMTEX'], hubRecords: ['nfdi4health-300'] },
  },
  {
    _id: 'h2',
    name: { en: 'University of Leipzig' },
    source: DataHolderSource.Manual,
    usedBy: { dataSourceKeys: [], hubRecords: [] },
  },
]

const dialogStub = {
  props: ['title', 'modelValue'],
  template: '<div v-if="modelValue"><h3>{{ title }}</h3><slot /><slot name="footer" /></div>',
}

const renderPage = async () => {
  render(AdminDataHolders, {
    global: {
      plugins: [ElementPlus],
      stubs: { ElDialog: dialogStub, RouterLink: { props: ['to'], template: '<a><slot /></a>' } },
    },
  })
  await flushPromises()
}

describe('AdminDataHolders.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getAll.mockResolvedValue(holders)
  })

  it('shows what uses each data holder and keeps the one in use from being removed', async () => {
    await renderPage()

    expect(screen.getByTestId('used-by-h1')).toHaveTextContent('GEMTEX')
    expect(screen.getByTestId('remove-holder-h1')).toBeDisabled()
    expect(screen.getByTestId('remove-holder-h2')).not.toBeDisabled()
    expect(screen.getByText('admin.holders_sourceHub')).toBeInTheDocument()
  })

  it('removes a data holder nothing uses after confirmation', async () => {
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    remove.mockResolvedValue(undefined)
    await renderPage()

    await fireEvent.click(screen.getByTestId('remove-holder-h2'))
    await flushPromises()

    expect(remove).toHaveBeenCalledWith('h2')
    expect(getAll).toHaveBeenCalledTimes(2)
  })

  it('says when the API refuses the removal because the data holder came into use', async () => {
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    remove.mockRejectedValue(httpError(409))
    await renderPage()

    await fireEvent.click(screen.getByTestId('remove-holder-h2'))
    await flushPromises()

    expect(showErrorMessage).toHaveBeenCalledWith('admin.holders_inUseCannotRemove')
  })

  it('adds a data holder by hand with one name', async () => {
    create.mockResolvedValue(holders[1])
    await renderPage()

    await fireEvent.click(screen.getByTestId('holders-add'))
    expect(screen.getByTestId('holder-save')).toBeDisabled()
    await fireEvent.update(screen.getByTestId('holder-name-de'), ' Uniklinik Köln ')
    await fireEvent.click(screen.getByTestId('holder-save'))
    await flushPromises()

    expect(create).toHaveBeenCalledWith({ name: { en: undefined, de: 'Uniklinik Köln' }, note: undefined })
  })

  it('says when the name is already in the list', async () => {
    create.mockRejectedValue(httpError(409))
    await renderPage()

    await fireEvent.click(screen.getByTestId('holders-add'))
    await fireEvent.update(screen.getByTestId('holder-name-en'), 'Charité')
    await fireEvent.click(screen.getByTestId('holder-save'))
    await flushPromises()

    expect(showErrorMessage).toHaveBeenCalledWith('admin.holders_alreadyInList')
  })
})
