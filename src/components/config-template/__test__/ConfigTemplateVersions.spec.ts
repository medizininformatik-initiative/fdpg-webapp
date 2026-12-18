import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { fireEvent, render, screen, within } from '@testing-library/vue'
import ElementPlus, { ElMessageBox } from 'element-plus'
import { AxiosError, AxiosHeaders } from 'axios'
import ConfigTemplateVersions from '@/components/config-template/ConfigTemplateVersions.vue'
import { TemplateStatus, type IConfigTemplate } from '@/types/config-template.types'
import { ConfigReleaseStatus } from '@/types/config-release.types'
import { VariableMethod } from '@/types/data-source-config.types'
import { BadRequestError } from '@/types/bad-request-error.enum'

const getMine = vi.fn()
const getOne = vi.fn()
const getAll = vi.fn()
const upload = vi.fn()
const discard = vi.fn()
const requestRelease = vi.fn()
const download = vi.fn()
const getGuidance = vi.fn()
const saveGuidance = vi.fn()
const downloadBlob = vi.fn()
const showErrorMessage = vi.fn()
const showSuccessMessage = vi.fn()
const getGuidanceImage = vi.fn()
const uploadGuidanceImage = vi.fn()

vi.mock('@/services/text-image/text-image.service', () => ({
  TextImageService: vi.fn().mockImplementation(() => ({ getGuidanceImage, uploadGuidanceImage })),
}))

vi.mock('@/services/data-source-config/data-source-config.service', () => ({
  DataSourceConfigService: vi.fn().mockImplementation(() => ({ getMine, getOne })),
}))

vi.mock('@/services/config-template/config-template.service', () => ({
  ConfigTemplateService: vi
    .fn()
    .mockImplementation(() => ({ getAll, upload, discard, requestRelease, download, getGuidance, saveGuidance })),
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

const template = (overrides: Partial<IConfigTemplate> = {}): IConfigTemplate => ({
  _id: 't1',
  dataSourceKey: 'GEMTEX',
  fileName: 'variables.xlsx',
  fileSize: 20_480,
  mimetype: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  fdpgFormat: true,
  columns: ['Item', 'Description', 'Needed (x)'],
  status: TemplateStatus.Draft,
  uploadedAt: '2026-12-14T09:00:00Z',
  uploadedBy: 'dsadmin-gemtex',
  ...overrides,
})

const httpError = (status: number) =>
  new AxiosError('Request failed', String(status), undefined, undefined, {
    status,
    statusText: '',
    data: {},
    headers: {},
    config: { headers: new AxiosHeaders() },
  })

const renderPart = async () => {
  const result = render(ConfigTemplateVersions, { global: { plugins: [ElementPlus] } })
  await flushPromises()
  return result
}

const chooseFile = async (container: Element) => {
  const input = container.querySelector('input[type="file"]') as HTMLInputElement
  const chosen = new File(['Item,Description,Needed (x)'], 'variables.csv', { type: 'text/csv' })
  Object.defineProperty(input, 'files', { value: [chosen] })
  await fireEvent.change(input)
  await flushPromises()
  return chosen
}

describe('ConfigTemplateVersions.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    getMine.mockResolvedValue([{ key: 'GEMTEX' }])
    getOne.mockResolvedValue({ key: 'GEMTEX', variableMethod: VariableMethod.A })
    getAll.mockResolvedValue([])
    getGuidance.mockResolvedValue({})
    getGuidanceImage.mockResolvedValue(new Blob(['png'], { type: 'image/png' }))
    URL.createObjectURL = vi.fn(() => 'blob:picture')
  })

  it('shows nothing for a data source with another method', async () => {
    getOne.mockResolvedValue({ key: 'RKI_PANEL', variableMethod: VariableMethod.B })
    await renderPart()
    expect(screen.queryByTestId('config-template')).not.toBeInTheDocument()
    expect(getAll).not.toHaveBeenCalled()
  })

  it('shows nothing for an account without a data source', async () => {
    getMine.mockResolvedValue([])
    await renderPart()
    expect(screen.queryByTestId('config-template')).not.toBeInTheDocument()
  })

  it('opens the data source chosen on /ds', async () => {
    localStorage.setItem('dataSourceAdminKey', 'OTHER')
    getMine.mockResolvedValue([{ key: 'GEMTEX' }, { key: 'OTHER' }])
    getOne.mockResolvedValue({ key: 'OTHER', variableMethod: VariableMethod.A })
    await renderPart()
    expect(getAll).toHaveBeenCalledWith('OTHER')
  })

  it('says when no template has been uploaded yet', async () => {
    await renderPart()
    expect(screen.getByTestId('template-empty')).toBeInTheDocument()
  })

  it('keeps a space between the version and the file name (feedback 2, point 6)', async () => {
    getAll.mockResolvedValue([template({ _id: 'r', version: 2, status: TemplateStatus.Released })])
    await renderPart()

    expect(screen.getByTestId('template-r').textContent).toContain(
      'admin.template_version {"version":2} variables.xlsx',
    )
  })

  it("says whether a version is in FDPG's format or the data source's own layout", async () => {
    getAll.mockResolvedValue([
      template({ _id: 'own', fdpgFormat: false, columns: ['Variable', 'Comment'] }),
      template({ _id: 'fdpg' }),
    ])
    await renderPart()

    expect(within(screen.getByTestId('template-own')).getByTestId('template-format').textContent).toContain(
      'admin.template_ownLayout',
    )
    const fdpg = screen.getByTestId('template-fdpg')
    expect(within(fdpg).getByTestId('template-format').textContent).toContain('admin.template_fdpgFormat')
    expect(fdpg.textContent).toContain('Item · Description · Needed (x)')
  })

  it('offers neither discard nor release for a released version, and lists retired ones apart', async () => {
    getAll.mockResolvedValue([
      template({ _id: 'r', version: 2, status: TemplateStatus.Released }),
      template({ _id: 'o', version: 1, status: TemplateStatus.Retired, fileName: 'old.xlsx' }),
    ])
    await renderPart()

    const released = screen.getByTestId('template-r')
    expect(within(released).queryByTestId('template-discard')).not.toBeInTheDocument()
    expect(within(released).queryByTestId('template-request')).not.toBeInTheDocument()
    expect(screen.queryByTestId('template-o')).not.toBeInTheDocument()
    expect(screen.getByTestId('template-retired').textContent).toContain('1 (old.xlsx)')
  })

  it("shows Admin's reason on a version that was sent back, and lets it be asked for again", async () => {
    getAll.mockResolvedValue([
      template({
        status: TemplateStatus.SentBack,
        releaseRequest: {
          _id: 'r1',
          status: ConfigReleaseStatus.SentBack,
          requestedAt: '2026-12-14T10:00:00Z',
          sendBackReason: 'Please add the units',
        },
      }),
    ])
    await renderPart()

    expect(screen.getByTestId('template-sent-back').textContent).toContain('Please add the units')
    expect(screen.getByTestId('template-request')).toBeInTheDocument()
  })

  it('uploads a new version and says which layout it found', async () => {
    upload.mockResolvedValue(template({ fdpgFormat: false }))
    const { container } = await renderPart()

    const chosen = await chooseFile(container)

    expect(upload).toHaveBeenCalledWith('GEMTEX', chosen)
    expect(showSuccessMessage).toHaveBeenCalledWith('admin.template_savedOwnLayout')
    expect(getAll).toHaveBeenCalledTimes(2)
  })

  it.each([
    [409, 'admin.template_alreadyWaiting'],
    [400, 'admin.template_uploadRefused'],
    [413, 'admin.template_tooLarge'],
    [503, 'admin.template_scannerDown'],
    [500, 'admin.template_uploadFailed'],
  ])('explains a refused upload (%i)', async (status, message) => {
    upload.mockRejectedValue(httpError(status))
    const { container } = await renderPart()
    await chooseFile(container)
    expect(showErrorMessage).toHaveBeenCalledWith(message)
  })

  it('names the file types this upload takes when it refuses a file with macros', async () => {
    const refused = httpError(400)
    refused.response!.data = { errors: [{ code: BadRequestError.VariableFileHasMacros }] }
    upload.mockRejectedValue(refused)
    const { container } = await renderPart()

    await chooseFile(container)

    expect(showErrorMessage).toHaveBeenCalledWith('admin.template_refusedMacros')
  })

  it('downloads a version under its own file name', async () => {
    const blob = new Blob(['x'])
    getAll.mockResolvedValue([template()])
    download.mockResolvedValue(blob)
    await renderPart()

    await fireEvent.click(screen.getByTestId('template-download'))
    await flushPromises()

    expect(download).toHaveBeenCalledWith('GEMTEX', 't1')
    expect(downloadBlob).toHaveBeenCalledWith(blob, 'variables.xlsx')
  })

  it('asks before discarding a version', async () => {
    getAll.mockResolvedValue([template()])
    vi.spyOn(ElMessageBox, 'confirm').mockRejectedValue(new Error('cancel'))
    await renderPart()

    await fireEvent.click(screen.getByTestId('template-discard'))
    await flushPromises()

    expect(discard).not.toHaveBeenCalled()
  })

  it('requests the release only with a change note', async () => {
    getAll.mockResolvedValue([template()])
    requestRelease.mockResolvedValue(template({ status: TemplateStatus.Pending }))
    await renderPart()

    await fireEvent.click(screen.getByTestId('template-request'))
    await flushPromises()
    expect(screen.getByTestId('change-note-send')).toBeDisabled()

    await fireEvent.update(screen.getByTestId('change-note-en'), 'The first template')
    await fireEvent.click(screen.getByTestId('change-note-send'))
    await flushPromises()

    expect(requestRelease).toHaveBeenCalledWith('GEMTEX', 't1', { de: undefined, en: 'The first template' })
    expect(showSuccessMessage).toHaveBeenCalledWith('admin.template_requested')
  })

  it('saves the guidance, which needs no release', async () => {
    getGuidance.mockResolvedValue({ text: { en: '<p>Mark the rows</p>' } })
    saveGuidance.mockResolvedValue({ text: { en: '<p>Mark the rows</p>' } })
    await renderPart()

    await fireEvent.click(screen.getByTestId('guidance-save'))
    await flushPromises()

    expect(saveGuidance).toHaveBeenCalledWith('GEMTEX', { de: undefined, en: '<p>Mark the rows</p>' }, [])
    expect(showSuccessMessage).toHaveBeenCalledWith('admin.template_guidanceSaved')
  })

  describe('pictures of the guidance (FDPG-28)', () => {
    const PICTURE = { imageId: 'img-1', alt: { de: 'Markierte Zeilen', en: 'Marked rows' } }

    it('shows the saved pictures and saves them with the text', async () => {
      getGuidance.mockResolvedValue({ text: { en: '<p>Mark</p>' }, images: [PICTURE] })
      saveGuidance.mockResolvedValue({ text: { en: '<p>Mark</p>' }, images: [PICTURE] })
      await renderPart()

      expect(screen.getByTestId('guidance-picture-1')).toBeInTheDocument()
      expect(getGuidanceImage).toHaveBeenCalledWith('GEMTEX', 'img-1')
      await fireEvent.click(screen.getByTestId('guidance-save'))
      await flushPromises()

      expect(saveGuidance).toHaveBeenCalledWith('GEMTEX', { de: undefined, en: '<p>Mark</p>' }, [PICTURE])
    })

    it('does not save while a picture lacks an alternative text', async () => {
      getGuidance.mockResolvedValue({ images: [PICTURE] })
      await renderPart()

      await fireEvent.update(screen.getByTestId('guidance-picture-1-alt-en'), '')

      expect(screen.getByTestId('guidance-alt-missing')).toHaveTextContent('textImage.altRequired')
      expect(screen.getByTestId('guidance-save')).toBeDisabled()
    })

    it('removes a picture before the save', async () => {
      getGuidance.mockResolvedValue({ images: [PICTURE] })
      saveGuidance.mockResolvedValue({})
      await renderPart()

      await fireEvent.click(screen.getByTestId('guidance-picture-1-remove'))
      await fireEvent.click(screen.getByTestId('guidance-save'))
      await flushPromises()

      expect(saveGuidance).toHaveBeenCalledWith('GEMTEX', { de: undefined, en: undefined }, [])
    })

    it('uploads a picture through the dialog and adds it to the list', async () => {
      uploadGuidanceImage.mockResolvedValue({ imageId: 'img-2', mimetype: 'image/png', size: 10 })
      await renderPart()

      await fireEvent.click(screen.getByTestId('guidance-add-picture'))
      await flushPromises()
      const input = screen.getByTestId('text-image-file') as HTMLInputElement
      Object.defineProperty(input, 'files', { value: [new File(['png'], 'rows.png', { type: 'image/png' })] })
      await fireEvent.change(input)
      await fireEvent.update(screen.getByTestId('text-image-alt-de'), 'Zeilen')
      await fireEvent.update(screen.getByTestId('text-image-alt-en'), 'Rows')
      await fireEvent.click(screen.getByTestId('text-image-submit'))
      await flushPromises()

      expect(uploadGuidanceImage).toHaveBeenCalledWith('GEMTEX', expect.any(File))
      expect(screen.getByTestId('guidance-picture-1')).toBeInTheDocument()
    })
  })
})
