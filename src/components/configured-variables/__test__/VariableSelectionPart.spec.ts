import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { fireEvent, render, screen } from '@testing-library/vue'
import ElementPlus, { ElMessageBox } from 'element-plus'
import { AxiosError, AxiosHeaders } from 'axios'
import VariableSelectionPart from '@/components/configured-variables/VariableSelectionPart.vue'
import type { IVariableSelection } from '@/types/config-template.types'

const get = vi.fn()
const downloadTemplate = vi.fn()
const upload = vi.fn()
const download = vi.fn()
const remove = vi.fn()
const downloadBlob = vi.fn()
const showErrorMessage = vi.fn()
const showSuccessMessage = vi.fn()

vi.mock('@/services/config-template/variable-selection.service', () => ({
  VariableSelectionService: vi
    .fn()
    .mockImplementation(() => ({ get, downloadTemplate, upload, download, remove })),
}))

vi.mock('@/utils/download-blob.util', () => ({ downloadBlob: (...args: unknown[]) => downloadBlob(...args) }))

vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({
    t: (key: string, params?: Record<string, unknown>) => (params ? `${key} ${JSON.stringify(params)}` : key),
    te: () => true,
    locale: { value: 'en' },
  })),
}))

vi.mock('@/composables/use-notifications', () => ({
  default: vi.fn(() => ({ showErrorMessage, showSuccessMessage })),
}))

const released = (overrides: Partial<IVariableSelection> = {}): IVariableSelection => ({
  key: 'GEMTEX',
  template: {
    dataSourceKey: 'GEMTEX',
    version: 2,
    fileName: 'variables.xlsx',
    fileSize: 20_480,
    mimetype: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    fdpgFormat: true,
    releasedAt: '2026-12-15T08:00:00Z',
  },
  outdated: false,
  ...overrides,
})

const marked = () => ({
  fileName: 'marked.xlsx',
  fileSize: 21_000,
  mimetype: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  templateVersion: 2,
  uploadedAt: '2026-12-15T09:00:00Z',
})

const httpError = (status: number) =>
  new AxiosError('Request failed', String(status), undefined, undefined, {
    status,
    statusText: '',
    data: {},
    headers: {},
    config: { headers: new AxiosHeaders() },
  })

const renderPart = async (props: Record<string, unknown> = {}) => {
  const result = render(VariableSelectionPart, {
    props: { proposalId: 'p1', dataSourceKey: 'GEMTEX', ...props },
    global: { plugins: [ElementPlus] },
  })
  await flushPromises()
  return result
}

const chooseFile = async (container: Element) => {
  const input = container.querySelector('input[type="file"]') as HTMLInputElement
  const chosen = new File(['x'], 'marked.xlsx')
  Object.defineProperty(input, 'files', { value: [chosen] })
  await fireEvent.change(input)
  await flushPromises()
  return chosen
}

describe('VariableSelectionPart.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    get.mockResolvedValue(released())
  })

  it('asks for the application to be saved first, instead of blaming the data source', async () => {
    await renderPart({ proposalId: undefined })

    expect(get).not.toHaveBeenCalled()
    expect(screen.getByTestId('variable-no-application')).toBeInTheDocument()
    expect(screen.queryByTestId('variable-no-template')).not.toBeInTheDocument()
  })

  it('says so while the data source has released no template', async () => {
    get.mockResolvedValue({ key: 'GEMTEX', outdated: false })
    await renderPart()
    expect(screen.getByTestId('variable-no-template')).toBeInTheDocument()
    expect(screen.queryByTestId('variable-upload')).not.toBeInTheDocument()
  })

  it("shows the data source's guidance above the download", async () => {
    get.mockResolvedValue(
      released({
        template: { ...released().template!, guidance: { text: { en: '<p>Mark the rows you need</p>' } } },
      }),
    )
    await renderPart()
    expect(screen.getByTestId('variable-guidance').innerHTML).toContain('Mark the rows you need')
  })

  it('downloads the released template under its own name', async () => {
    const blob = new Blob(['x'])
    downloadTemplate.mockResolvedValue(blob)
    await renderPart()

    await fireEvent.click(screen.getByTestId('variable-download-template'))
    await flushPromises()

    expect(downloadTemplate).toHaveBeenCalledWith('GEMTEX')
    expect(downloadBlob).toHaveBeenCalledWith(blob, 'variables.xlsx')
  })

  it('uploads the marked file and shows the template version it was made from', async () => {
    upload.mockResolvedValue(released({ file: marked() }))
    const { container } = await renderPart()

    const chosen = await chooseFile(container)

    expect(upload).toHaveBeenCalledWith('p1', 'GEMTEX', chosen)
    expect(showSuccessMessage).toHaveBeenCalledWith('proposal.variables_uploadSaved')
    expect(screen.getByTestId('variable-file').textContent).toContain('"version":2')
  })

  it.each([
    [400, 'proposal.variables_uploadRefused'],
    [413, 'proposal.variables_tooLarge'],
    [503, 'proposal.variables_scannerDown'],
    [500, 'proposal.variables_uploadFailed'],
  ])('explains a refused upload (%i)', async (status, message) => {
    upload.mockRejectedValue(httpError(status))
    const { container } = await renderPart()
    await chooseFile(container)
    expect(showErrorMessage).toHaveBeenCalledWith(message)
  })

  it('warns about a file from an older template version instead of refusing it', async () => {
    get.mockResolvedValue(released({ file: { ...marked(), templateVersion: 1 }, outdated: true }))
    await renderPart()

    expect(screen.getByTestId('variable-outdated')).toBeInTheDocument()
    expect(screen.getByTestId('variable-file')).toBeInTheDocument()
    expect(screen.getByTestId('variable-upload')).toBeInTheDocument()
  })

  it('removes the marked file once the researcher has confirmed it', async () => {
    get.mockResolvedValue(released({ file: marked() }))
    remove.mockResolvedValue(released())
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm')
    await renderPart()

    await fireEvent.click(screen.getByTestId('variable-remove'))
    await flushPromises()

    expect(remove).toHaveBeenCalledWith('p1', 'GEMTEX')
    expect(screen.getByTestId('variable-no-file')).toBeInTheDocument()
  })

  // Removing deletes the stored file, so a stray click must not do it.
  it('keeps the file when the researcher cancels', async () => {
    get.mockResolvedValue(released({ file: marked() }))
    vi.spyOn(ElMessageBox, 'confirm').mockRejectedValue(new Error('cancel'))
    await renderPart()

    await fireEvent.click(screen.getByTestId('variable-remove'))
    await flushPromises()

    expect(remove).not.toHaveBeenCalled()
    expect(screen.getByTestId('variable-file')).toBeInTheDocument()
  })

  it('offers no upload and no removal in review mode', async () => {
    get.mockResolvedValue(released({ file: marked() }))
    await renderPart({ disabled: true })

    expect(screen.queryByTestId('variable-upload')).not.toBeInTheDocument()
    expect(screen.queryByTestId('variable-remove')).not.toBeInTheDocument()
    expect(screen.getByTestId('variable-download-file')).toBeInTheDocument()
  })

  // "This data source has not released a template yet" is a statement about the data source; a request that
  // failed must not make it.
  it('says the part could not be read when the call fails', async () => {
    get.mockRejectedValue(new Error('network'))
    await renderPart()

    expect(screen.getByTestId('variable-load-failed')).toBeInTheDocument()
    expect(screen.queryByTestId('variable-no-template')).not.toBeInTheDocument()
  })

})
