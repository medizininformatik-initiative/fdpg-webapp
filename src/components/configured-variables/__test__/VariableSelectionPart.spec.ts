import { defineComponent, h, nextTick, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { fireEvent, render, screen } from '@testing-library/vue'
import ElementPlus, { ElMessageBox } from 'element-plus'
import { AxiosError, AxiosHeaders } from 'axios'
import VariableSelectionPart from '@/components/configured-variables/VariableSelectionPart.vue'
import type { IVariableFile, IVariableSelection } from '@/types/config-template.types'
import { VariableMethod } from '@/types/data-source-config.types'

const get = vi.fn()
const downloadTemplate = vi.fn()
const upload = vi.fn()
const download = vi.fn()
const remove = vi.fn()
const downloadBlob = vi.fn()
const showErrorMessage = vi.fn()
const showSuccessMessage = vi.fn()

vi.mock('@/services/config-template/variable-selection.service', () => ({
  VariableSelectionService: vi.fn().mockImplementation(() => ({ get, downloadTemplate, upload, download, remove })),
}))

const getOfferedGuidanceImage = vi.fn()
vi.mock('@/services/text-image/text-image.service', () => ({
  TextImageService: vi.fn().mockImplementation(() => ({ getOfferedGuidanceImage })),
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
    columns: ['Item', 'Description', 'Needed (x)'],
    releasedAt: '2026-12-15T08:00:00Z',
  },
  outdated: false,
  ...overrides,
})

const marked = (overrides: Partial<IVariableFile> = {}): IVariableFile => ({
  fileName: 'marked.xlsx',
  fileSize: 21_000,
  mimetype: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  templateVersion: 2,
  uploadedAt: '2026-12-15T09:00:00Z',
  ...overrides,
})

const httpError = (status: number, code?: string) =>
  new AxiosError('Request failed', String(status), undefined, undefined, {
    status,
    statusText: '',
    data: code ? { errors: [{ code }] } : {},
    headers: {},
    config: { headers: new AxiosHeaders() },
  })

const refusalText = () => screen.getByTestId('variable-refused').textContent ?? ''

const renderPart = async (props: Record<string, unknown> = {}) => {
  const result = render(VariableSelectionPart, {
    props: { proposalId: 'p1', dataSourceKey: 'GEMTEX', variableMethod: VariableMethod.A, ...props },
    global: { plugins: [ElementPlus] },
  })
  await flushPromises()
  return result
}

const chooseFile = async (container: Element) => {
  const input = container.querySelector('input[type="file"]') as HTMLInputElement
  const chosen = new File(['x'], 'marked.xlsx')
  Object.defineProperty(input, 'files', { value: [chosen], configurable: true })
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
    expect(screen.queryByTestId('variable-guidance-images')).not.toBeInTheDocument()
  })

  it("shows the guidance's pictures to the researcher, each with its alternative text (FDPG-28)", async () => {
    getOfferedGuidanceImage.mockResolvedValue(new Blob(['png'], { type: 'image/png' }))
    URL.createObjectURL = vi.fn(() => 'blob:rows')
    get.mockResolvedValue(
      released({
        template: {
          ...released().template!,
          guidance: { images: [{ imageId: 'img-1', alt: { de: 'Markierte Zeilen', en: 'Marked rows' } }] },
        },
      }),
    )
    await renderPart()
    await flushPromises()

    expect(screen.getByRole('img', { name: 'Marked rows' })).toHaveAttribute('src', 'blob:rows')
    expect(getOfferedGuidanceImage).toHaveBeenCalledWith('GEMTEX', 'img-1')
  })

  it('separates the template version from the file name', async () => {
    const { container } = await renderPart()
    const line = container.querySelector('.template')!.textContent!.replace(/\s+/g, ' ')
    // 18 December 2026: "Template version 4A_template.xlsx" had no space.
    expect(line).toMatch(/\S variables\.xlsx/)
    expect(line.indexOf(' variables.xlsx')).toBeGreaterThan(0)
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

  it('says what FDPG checked once a file is stored', async () => {
    get.mockResolvedValue(released({ file: marked({ scanned: true }) }))
    await renderPart()

    const checks = screen.getByTestId('variable-checks').textContent ?? ''
    expect(checks).toContain('proposal.variables_checkType')
    expect(checks).toContain('proposal.variables_checkSize')
    expect(checks).toContain('proposal.variables_checkScan')
    expect(checks).toContain('proposal.variables_checkVersion {"version":2}')
  })

  // S2: scanning can be switched off. The scan line is a security statement, so it is made only when the API
  // says a scan ran and found nothing.
  it.each([
    ['the API says no scan ran', false],
    ['the API says nothing about a scan', undefined],
  ])('claims no scan when %s', async (_case, scanned) => {
    get.mockResolvedValue(released({ file: marked({ scanned }) }))
    await renderPart()

    const checks = screen.getByTestId('variable-checks').textContent ?? ''
    expect(checks).not.toContain('proposal.variables_checkScan')
    expect(screen.queryByTestId('variable-check-scan')).not.toBeInTheDocument()
    expect(checks).toContain('proposal.variables_checkType')
    expect(checks).toContain('proposal.variables_checkVersion {"version":2}')
  })

  it('claims a scan after an upload only when the answer says one ran', async () => {
    upload.mockResolvedValueOnce(released({ file: marked({ scanned: false }) }))
    const { container } = await renderPart()

    await chooseFile(container)
    expect(screen.queryByTestId('variable-check-scan')).not.toBeInTheDocument()

    upload.mockResolvedValueOnce(released({ file: marked({ scanned: true }) }))
    await chooseFile(container)
    expect(screen.getByTestId('variable-check-scan').textContent).toContain('proposal.variables_checkScan')
  })

  it('lists what the file marks when FDPG counted it', async () => {
    get.mockResolvedValue(
      released({
        file: marked({
          markedCount: 2,
          markedRows: [
            { item: 'Age', description: 'Years at the time of the visit' },
            { item: 'Diagnosis', description: 'ICD-10 code' },
          ],
        }),
      }),
    )
    await renderPart()

    const block = screen.getByTestId('variable-marked').textContent ?? ''
    expect(block).toContain('proposal.variables_marked {"count":2}')
    expect(block).toContain('Years at the time of the visit')
    expect(block).toContain('Diagnosis')
    expect(screen.queryByTestId('variable-marked-capped')).not.toBeInTheDocument()
  })

  // A file in the data source's own layout is kept as it is, so there is no count to show.
  it('shows no marked block for a file FDPG did not count', async () => {
    get.mockResolvedValue(released({ file: marked() }))
    await renderPart()
    expect(screen.queryByTestId('variable-marked')).not.toBeInTheDocument()
  })

  it('says so when it shows fewer rows than the file marks', async () => {
    get.mockResolvedValue(
      released({ file: marked({ markedCount: 2_400, markedRows: [{ item: 'Age', description: 'Years' }] }) }),
    )
    await renderPart()

    expect(screen.getByTestId('variable-marked-capped').textContent).toContain('{"shown":1,"count":2400}')
  })

  it.each([
    ['400-022', 'proposal.variables_refusedMacrosTitle', 'proposal.variables_refusedMacros'],
    ['400-023', 'proposal.variables_refusedColumnsTitle', 'proposal.variables_refusedColumns'],
    ['400-024', 'proposal.variables_refusedNothingTitle', 'proposal.variables_refusedNothing'],
    // 18 December 2026: .xls had no reason and only "400".
    ['400-025', 'proposal.variables_refusedLegacyTitle', 'general.uploadLegacyWorkbook'],
  ])('names the problem beside the upload field (%s)', async (code, title, message) => {
    upload.mockRejectedValue(httpError(400, code))
    const { container } = await renderPart()

    await chooseFile(container)

    expect(refusalText()).toContain(title)
    expect(refusalText()).toContain('marked.xlsx')
    expect(refusalText()).toContain(message)
    expect(refusalText()).toContain('proposal.variables_notStored')
    expect(screen.getByTestId('variable-refused-code').textContent).toBe(code)
    expect(showErrorMessage).not.toHaveBeenCalled()
  })

  it.each([
    [400, undefined, 'proposal.variables_refusedTitle', 'proposal.variables_uploadRefused', '400'],
    [413, undefined, 'proposal.variables_refusedSizeTitle', 'proposal.variables_tooLarge', '413'],
    [503, undefined, 'proposal.variables_refusedTitle', 'proposal.variables_scannerDown', '503'],
    [500, undefined, 'proposal.variables_refusedTitle', 'proposal.variables_uploadFailed', '500'],
    [422, '422-001', 'proposal.variables_refusedTitle', 'general.uploadVirusDetected', '422-001'],
    // The API's own size refusal names the limit too, not only "too large".
    [413, '413-001', 'proposal.variables_refusedSizeTitle', 'proposal.variables_tooLarge', '413-001'],
    // The shared "format not supported" text has no full stop; page 3 says which formats to use instead.
    [400, '400-009', 'proposal.variables_refusedTitle', 'proposal.variables_uploadRefused', '400-009'],
  ])('explains every other refusal in the same place (%i)', async (status, code, title, message, reference) => {
    upload.mockRejectedValue(httpError(status, code))
    const { container } = await renderPart()

    await chooseFile(container)

    expect(refusalText()).toContain(title)
    expect(refusalText()).toContain(message)
    expect(screen.getByTestId('variable-refused-code').textContent).toBe(reference)
  })

  it('refuses a file over 10 MB before sending it (17 December 2026)', async () => {
    const { container } = await renderPart()
    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    const big = new File(['x'], 'A_too_large_11MB.csv')
    Object.defineProperty(big, 'size', { value: 11_534_386 })
    Object.defineProperty(input, 'files', { value: [big], configurable: true })
    await fireEvent.change(input)
    await flushPromises()

    expect(upload).not.toHaveBeenCalled()
    expect(refusalText()).toContain('proposal.variables_refusedSizeTitle')
    expect(refusalText()).toContain('A_too_large_11MB.csv')
    expect(refusalText()).toContain('proposal.variables_tooLarge')
    expect(screen.getByTestId('variable-refused-code').textContent).toBe('413-001')
  })

  it('gives a reference code also when no answer came back', async () => {
    upload.mockRejectedValue(new AxiosError('Network Error', 'ERR_NETWORK'))
    const { container } = await renderPart()

    await chooseFile(container)

    expect(refusalText()).toContain('proposal.variables_uploadFailed')
    expect(screen.getByTestId('variable-refused-code').textContent).toBe('ERR_NETWORK')
  })

  it('takes the message away again when the next file is accepted', async () => {
    upload.mockRejectedValueOnce(httpError(400, '400-024'))
    const { container } = await renderPart()
    await chooseFile(container)
    expect(screen.getByTestId('variable-refused')).toBeInTheDocument()

    upload.mockResolvedValue(released({ file: marked({ markedCount: 1, markedRows: [] }) }))
    await chooseFile(container)

    expect(screen.queryByTestId('variable-refused')).not.toBeInTheDocument()
  })

  it('says that the file is being checked while the upload runs', async () => {
    let finish: (value: IVariableSelection) => void = () => undefined
    upload.mockReturnValue(new Promise<IVariableSelection>((resolve) => (finish = resolve)))
    const { container } = await renderPart()

    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    Object.defineProperty(input, 'files', { value: [new File(['x'], 'marked.xlsx')], configurable: true })
    await fireEvent.change(input)
    await nextTick()

    // The upload may run without a malware scan, so the waiting line names none.
    expect(screen.getByTestId('variable-checking').textContent?.trim()).toBe('proposal.variables_uploading')

    finish(released({ file: marked() }))
    await flushPromises()

    expect(screen.queryByTestId('variable-checking')).not.toBeInTheDocument()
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

  describe('the free-text field', () => {
    it('is shown for every variable method, because no data source can remove it', async () => {
      for (const method of [VariableMethod.A, VariableMethod.B, VariableMethod.C]) {
        const { unmount } = await renderPart({ variableMethod: method })
        expect(screen.getByTestId('variable-free-text')).toBeInTheDocument()
        unmount()
      }
    })

    it('keeps the heading for Method A and C, which bring a block of their own', async () => {
      for (const method of [VariableMethod.A, VariableMethod.C]) {
        const { unmount } = await renderPart({ variableMethod: method })
        expect(screen.getByRole('heading', { name: 'proposal.variables_title' })).toBeInTheDocument()
        unmount()
      }
    })

    it('drops the heading for Method B while its own part is not given in the slot', async () => {
      await renderPart({ variableMethod: VariableMethod.B })

      expect(screen.queryByRole('heading', { name: 'proposal.variables_title' })).not.toBeInTheDocument()
      expect(screen.getByTestId('variable-free-text')).toBeInTheDocument()
    })

    it('takes the heading back once Method B gives its part in the slot', async () => {
      render(VariableSelectionPart, {
        props: { proposalId: 'p1', dataSourceKey: 'GEMTEX', variableMethod: VariableMethod.B },
        slots: { default: '<p>The waves of the data dictionary</p>' },
        global: { plugins: [ElementPlus] },
      })
      await flushPromises()

      expect(screen.getByRole('heading', { name: 'proposal.variables_title' })).toBeInTheDocument()
    })

    // Slots are not reactive, so the heading is worked out on every render rather than cached.
    it('follows the slot when the parent gives it or takes it away on a later render', async () => {
      const hasSlot = ref(false)
      const Parent = defineComponent({
        setup: () => () =>
          h(
            VariableSelectionPart,
            { proposalId: 'p1', dataSourceKey: 'GEMTEX', variableMethod: VariableMethod.B },
            hasSlot.value ? { default: () => h('p', 'The waves of the data dictionary') } : {},
          ),
      })
      render(Parent, { global: { plugins: [ElementPlus] } })
      await flushPromises()
      expect(screen.queryByRole('heading', { name: 'proposal.variables_title' })).not.toBeInTheDocument()

      hasSlot.value = true
      await flushPromises()
      expect(screen.getByRole('heading', { name: 'proposal.variables_title' })).toBeInTheDocument()

      hasSlot.value = false
      await flushPromises()
      expect(screen.queryByRole('heading', { name: 'proposal.variables_title' })).not.toBeInTheDocument()
    })

    it('leaves the template block out for Method B and C, and asks for no template', async () => {
      await renderPart({ variableMethod: VariableMethod.C })

      expect(get).not.toHaveBeenCalled()
      expect(screen.queryByTestId('variable-upload')).not.toBeInTheDocument()
      expect(screen.queryByTestId('variable-no-template')).not.toBeInTheDocument()
      expect(screen.getByTestId('variable-free-text')).toBeInTheDocument()
    })

    it("shows a Method C description above the box, as the researcher's hint", async () => {
      await renderPart({
        variableMethod: VariableMethod.C,
        settings: { methodCDescription: { en: 'Name the measurements you need' } },
      })

      expect(screen.getByTestId('variable-free-text-description')).toHaveTextContent('Name the measurements you need')
      expect(screen.getByTestId('variable-free-text')).toHaveTextContent('proposal.variables_freeTextLabelC')
    })

    it('asks "Anything else about the data you need?" for Method A unless the data source renamed it', async () => {
      const { unmount } = await renderPart()
      expect(screen.getByTestId('variable-free-text')).toHaveTextContent('proposal.variables_freeTextLabel')
      expect(screen.queryByTestId('variable-free-text-description')).not.toBeInTheDocument()
      unmount()

      await renderPart({ settings: { freeTextLabel: { en: 'Anything we should know?' } } })
      expect(screen.getByTestId('variable-free-text')).toHaveTextContent('Anything we should know?')
    })

    it('shows the answer the application holds and reports every change', async () => {
      const { emitted } = await renderPart({ text: 'Blood counts' })
      const box = screen.getByTestId('variable-free-text-input') as HTMLTextAreaElement

      expect(box.value).toBe('Blood counts')

      await fireEvent.update(box, 'Blood counts and age')
      expect(emitted()['update:text']).toEqual([['Blood counts and age']])
    })

    it('takes no answer in review mode', async () => {
      await renderPart({ disabled: true })

      expect(screen.getByTestId('variable-free-text-input')).toBeDisabled()
    })
  })
})
