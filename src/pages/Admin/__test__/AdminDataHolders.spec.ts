import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { fireEvent, render, screen } from '@testing-library/vue'
import ElementPlus, { ElMessageBox } from 'element-plus'
import { AxiosError, AxiosHeaders } from 'axios'
import { ref } from 'vue'
import AdminDataHolders from '@/pages/Admin/AdminDataHolders.vue'
import { DataHolderImportResult, DataHolderSource, type IDataHolder } from '@/types/data-holder.types'

const getAll = vi.fn()
const create = vi.fn()
const remove = vi.fn()
const importHolders = vi.fn()
const showSuccessMessage = vi.fn()
const showErrorMessage = vi.fn()

vi.mock('@/services/data-holder/data-holder.service', () => ({
  DataHolderService: vi.fn().mockImplementation(() => ({ getAll, create, remove, import: importHolders })),
}))
vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({
    t: (key: string, values?: Record<string, unknown>) => (values ? `${key} ${JSON.stringify(values)}` : key),
    te: () => true,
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

  describe('import from a spreadsheet (FDPG-26)', () => {
    const file = new File(['Name (English)\nJena'], 'holders.csv', { type: 'text/csv' })
    const preview = (extra = {}) => ({
      fileName: 'holders.csv',
      preview: true,
      rows: [
        { line: 2, name: { en: 'Jena' }, result: DataHolderImportResult.New },
        { line: 3, name: { en: 'Charité' }, result: DataHolderImportResult.InList },
      ],
      added: 1,
      skipped: 1,
      truncated: false,
      scanned: false,
      ...extra,
    })

    const chooseFile = async () => {
      await fireEvent.click(screen.getByTestId('holders-import'))
      const input = screen.getByTestId('holders-import-dialog').querySelector('input[type=file]') as HTMLInputElement
      Object.defineProperty(input, 'files', { value: [file], configurable: true })
      await fireEvent.change(input)
      await flushPromises()
    }

    it('reads the file into a preview, then imports the new rows', async () => {
      importHolders.mockResolvedValueOnce(preview()).mockResolvedValueOnce(preview({ preview: false }))
      await renderPage()
      await chooseFile()

      expect(importHolders).toHaveBeenCalledWith(expect.any(File), true)
      expect(screen.getByTestId('holders-import-preview')).toHaveTextContent('Jena')
      expect(screen.getByTestId('holders-import-preview')).toHaveTextContent(
        `admin.holders_importResult_${DataHolderImportResult.InList}`,
      )

      await fireEvent.click(screen.getByTestId('holders-import-confirm'))
      await flushPromises()

      expect(importHolders).toHaveBeenLastCalledWith(expect.any(File), false)
      expect(showSuccessMessage).toHaveBeenCalled()
      expect(getAll).toHaveBeenCalledTimes(2)
    })

    it('offers no import when every row is already in the list', async () => {
      importHolders.mockResolvedValue(preview({ added: 0 }))
      await renderPage()
      await chooseFile()
      expect(screen.getByTestId('holders-import-confirm')).toBeDisabled()
    })

    it('names the columns of a file without name columns', async () => {
      const refusal = httpError(400)
      refusal.response!.data = { problem: 'NO_NAME_COLUMNS', columns: ['Organisation', 'Role'] }
      importHolders.mockRejectedValue(refusal)
      await renderPage()
      await chooseFile()

      expect(screen.getByTestId('holders-import-error')).toHaveTextContent('admin.holders_importNoNameColumns')
      expect(screen.getByTestId('holders-import-error')).toHaveTextContent('Organisation, Role')
    })

    it('marks an imported data holder whose file was not scanned', async () => {
      getAll.mockResolvedValue([
        {
          _id: 'h9',
          name: { en: 'Jena' },
          source: DataHolderSource.Import,
          importFileName: 'holders.csv',
          importScanned: false,
          usedBy: { dataSourceKeys: [], hubRecords: [] },
        },
      ])
      await renderPage()
      expect(screen.getByText(/holders\.csv/)).toBeInTheDocument()
      expect(screen.getByTestId('not-scanned-h9')).toBeInTheDocument()
    })
  })
})
