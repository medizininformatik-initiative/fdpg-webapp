import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { fireEvent, render, screen, within } from '@testing-library/vue'
import ElementPlus, { ElMessageBox } from 'element-plus'
import { AxiosError, AxiosHeaders } from 'axios'
import DataDictionaryWaveFiles from '@/components/data-dictionary/DataDictionaryWaveFiles.vue'
import { ProblemLevel, WaveFileStatus, type IWaveFile, type IWaveFileReport } from '@/types/data-dictionary.types'
import { ConfigReleaseStatus } from '@/types/config-release.types'
import { VariableMethod } from '@/types/data-source-config.types'

const getMine = vi.fn()
const getOne = vi.fn()
const getAll = vi.fn()
const getReport = vi.fn()
const upload = vi.fn()
const discard = vi.fn()
const requestRelease = vi.fn()
const showErrorMessage = vi.fn()
const showSuccessMessage = vi.fn()

vi.mock('@/services/data-source-config/data-source-config.service', () => ({
  DataSourceConfigService: vi.fn().mockImplementation(() => ({ getMine, getOne })),
}))

vi.mock('@/services/data-dictionary/data-dictionary.service', () => ({
  DataDictionaryService: vi.fn().mockImplementation(() => ({
    getAll,
    getOne: getReport,
    upload,
    discard,
    requestRelease,
  })),
}))

vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({
    t: (key: string, params?: Record<string, unknown>) => (params ? `${key} ${JSON.stringify(params)}` : key),
  })),
}))

vi.mock('@/composables/use-notifications', () => ({
  default: vi.fn(() => ({ showErrorMessage, showSuccessMessage })),
}))

const file = (overrides: Partial<IWaveFile> = {}): IWaveFile => ({
  _id: 'f1',
  dataSourceKey: 'RKI_PANEL',
  readable: true,
  wave: '2024',
  version: '1.0.0',
  status: WaveFileStatus.Draft,
  summary: { variables: 576, level1: 20, level2: 80, questionnaires: ['A', 'B'], errors: 0, warnings: 0 },
  fileName: 'panel-2024.json',
  fileSize: 300_000,
  uploadedAt: '2026-12-10T10:00:00Z',
  ...overrides,
})

const report = (overrides: Partial<IWaveFileReport> = {}): IWaveFileReport => ({
  ...file(),
  problems: [],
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
  const result = render(DataDictionaryWaveFiles, { global: { plugins: [ElementPlus] } })
  await flushPromises()
  return result
}

const chooseFile = async (container: Element) => {
  const input = container.querySelector('input[type="file"]') as HTMLInputElement
  const chosen = new File(['{}'], 'panel-2024.json', { type: 'application/json' })
  Object.defineProperty(input, 'files', { value: [chosen] })
  await fireEvent.change(input)
  await flushPromises()
  return chosen
}

describe('DataDictionaryWaveFiles.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    getMine.mockResolvedValue([{ key: 'RKI_PANEL' }])
    getOne.mockResolvedValue({ key: 'RKI_PANEL', variableMethod: VariableMethod.B })
    getAll.mockResolvedValue([])
  })

  it('shows nothing for a data source with another method', async () => {
    getOne.mockResolvedValue({ key: 'GEMTEX', variableMethod: VariableMethod.A })
    await renderPart()
    expect(screen.queryByTestId('wave-files')).not.toBeInTheDocument()
    expect(getAll).not.toHaveBeenCalled()
  })

  it('shows nothing for an account without a data source', async () => {
    getMine.mockResolvedValue([])
    await renderPart()
    expect(screen.queryByTestId('wave-files')).not.toBeInTheDocument()
    expect(getOne).not.toHaveBeenCalled()
  })

  it('opens the data source chosen on /ds', async () => {
    localStorage.setItem('dataSourceAdminKey', 'OTHER')
    getMine.mockResolvedValue([{ key: 'RKI_PANEL' }, { key: 'OTHER' }])
    getOne.mockResolvedValue({ key: 'OTHER', variableMethod: VariableMethod.B })
    await renderPart()
    expect(getOne).toHaveBeenCalledWith('OTHER')
    expect(getAll).toHaveBeenCalledWith('OTHER')
  })

  it('says when there is no file yet', async () => {
    await renderPart()
    expect(screen.getByTestId('wave-files-empty')).toBeInTheDocument()
  })

  it('keeps a space between the version and the file name (feedback 2, point 6)', async () => {
    getAll.mockResolvedValue([file({ _id: 'r', status: WaveFileStatus.Released })])
    await renderPart()

    expect(screen.getByTestId('wave-file-r').textContent).toContain('dataDictionary.version {"version":"1.0.0"} ')
  })

  it('groups the files by wave, says what researchers see, and lists replaced versions', async () => {
    getAll.mockResolvedValue([
      file({ _id: 'd', version: '1.1.0', status: WaveFileStatus.Draft }),
      file({ _id: 'r', status: WaveFileStatus.Released }),
      file({ _id: 'o', version: '0.9.0', status: WaveFileStatus.Retired, fileName: 'old.json' }),
      file({ _id: 'n', wave: null, readable: false, version: undefined, fileName: 'broken.json' }),
    ])
    await renderPart()

    const wave = screen.getByTestId('wave-2024')
    expect(within(wave).getByText(/dataDictionary.releasedVersion \{"version":"1.0.0"\}/)).toBeInTheDocument()
    expect(within(wave).getByTestId('wave-retired').textContent).toContain('0.9.0 (old.json)')
    expect(within(wave).queryByTestId('wave-file-o')).not.toBeInTheDocument()
    expect(within(screen.getByTestId('wave-unreadable')).getByText('dataDictionary.unreadable')).toBeInTheDocument()
    expect(within(screen.getByTestId('wave-file-r')).queryByTestId('wave-file-discard')).not.toBeInTheDocument()
    expect(within(screen.getByTestId('wave-file-d')).getByTestId('wave-file-discard')).toBeInTheDocument()
  })

  it('uploads a file, shows its report at once and lists the files again', async () => {
    upload.mockResolvedValue(
      report({
        summary: { ...file().summary, errors: 1, warnings: 1 },
        problems: [
          {
            level: ProblemLevel.Error,
            code: 'DUPLICATE_NAME',
            path: 'resources[0].schema.fields[2].name',
            variable: 'age',
            params: { firstPath: 'resources[0].schema.fields[0].name' },
          },
          {
            level: ProblemLevel.Warning,
            code: 'UNKNOWN_PROPERTY',
            path: 'resources[0].schema.fields[0].creator',
            variable: 'age',
            params: { property: 'creator' },
          },
        ],
      }),
    )
    getAll.mockResolvedValueOnce([]).mockResolvedValueOnce([file({ summary: { ...file().summary, errors: 1 } })])
    const { container } = await renderPart()

    const chosen = await chooseFile(container)

    expect(upload).toHaveBeenCalledWith('RKI_PANEL', chosen)
    expect(showSuccessMessage).toHaveBeenCalledWith('dataDictionary.savedWithErrors')
    const shown = screen.getByTestId('wave-file-report')
    expect(shown.textContent).toContain('dataDictionary.problem_DUPLICATE_NAME')
    expect(shown.textContent).toContain('"variable":"age"')
    expect(shown.textContent).toContain('resources[0].schema.fields[2].name')
    expect(shown.textContent).toContain('dataDictionary.problem_UNKNOWN_PROPERTY')
    expect(screen.getByTestId('wave-file-request')).toBeDisabled()
  })

  it.each([
    [409, 'dataDictionary.waveWaiting'],
    [400, 'dataDictionary.uploadRefused'],
    [413, 'dataDictionary.tooLarge'],
    [503, 'dataDictionary.scannerDown'],
    [500, 'dataDictionary.uploadFailed'],
  ])('explains a refused upload (%i)', async (status, message) => {
    upload.mockRejectedValue(httpError(status))
    const { container } = await renderPart()
    await chooseFile(container)
    expect(showErrorMessage).toHaveBeenCalledWith(message)
  })

  it('opens and closes the report of a file, with the changes against the released version', async () => {
    getAll.mockResolvedValue([file()])
    getReport.mockResolvedValue(
      report({
        changes: { againstFileId: 'r', againstVersion: '0.9.0', added: ['new1'], removed: [], changed: ['age'] },
      }),
    )
    await renderPart()

    await fireEvent.click(screen.getByTestId('wave-file-toggle'))
    await flushPromises()

    expect(getReport).toHaveBeenCalledWith('RKI_PANEL', 'f1')
    expect(screen.getByText('dataDictionary.noProblems')).toBeInTheDocument()
    const changes = screen.getByTestId('wave-file-changes')
    expect(changes.textContent).toContain('new1')
    expect(changes.textContent).toContain('dataDictionary.changes_changed {"n":1}')
    expect(changes.textContent).not.toContain('changes_removed')

    await fireEvent.click(screen.getByTestId('wave-file-toggle'))
    expect(screen.queryByTestId('wave-file-report')).not.toBeInTheDocument()
  })

  it('names no variable for an unknown property of the package', async () => {
    getAll.mockResolvedValue([file({ summary: { ...file().summary, warnings: 2 } })])
    getReport.mockResolvedValue(
      report({
        problems: [
          { level: ProblemLevel.Warning, code: 'UNKNOWN_PROPERTY', path: 'creator', params: { property: 'creator' } },
          {
            level: ProblemLevel.Warning,
            code: 'UNKNOWN_PROPERTY',
            path: 'resources[0].schema.fields[0].creator',
            variable: 'age',
            params: { property: 'creator' },
          },
        ],
      }),
    )
    await renderPart()
    await fireEvent.click(screen.getByTestId('wave-file-toggle'))
    await flushPromises()

    const text = screen.getByTestId('wave-file-report').textContent
    expect(text).toContain('dataDictionary.problem_UNKNOWN_PROPERTY_PACKAGE')
    expect(text).toContain('dataDictionary.problem_UNKNOWN_PROPERTY {"variable":"age"')
  })

  it('names which wave rule a WAVE_ID_MISMATCH broke', async () => {
    getAll.mockResolvedValue([file({ summary: { ...file().summary, errors: 1 } })])
    getReport.mockResolvedValue(
      report({
        problems: [
          { level: ProblemLevel.Error, code: 'WAVE_ID_MISMATCH', params: { fileHasWave: true, wave: '2024' } },
          { level: ProblemLevel.Error, code: 'WAVE_ID_MISMATCH', params: { fileHasWave: false, otherWave: '2024' } },
        ],
      }),
    )
    await renderPart()
    await fireEvent.click(screen.getByTestId('wave-file-toggle'))
    await flushPromises()

    const text = screen.getByTestId('wave-file-report').textContent
    expect(text).toContain('dataDictionary.problem_WAVE_ID_MISMATCH_FILE_HAS_WAVE')
    expect(text).toContain('dataDictionary.problem_WAVE_ID_MISMATCH_FILE_HAS_NONE')
  })

  it('shows why Admin sent a file back', async () => {
    getAll.mockResolvedValue([
      file({
        status: WaveFileStatus.SentBack,
        releaseRequest: {
          _id: 'q',
          status: ConfigReleaseStatus.SentBack,
          requestedAt: '2026-12-10T10:00:00Z',
          sendBackReason: 'Bitte Version erhöhen',
        },
      }),
    ])
    await renderPart()
    expect(screen.getByTestId('wave-file-sent-back').textContent).toContain('Bitte Version erhöhen')
  })

  it('requests the release with a change note in one language', async () => {
    getAll.mockResolvedValue([file()])
    requestRelease.mockResolvedValue(report({ status: WaveFileStatus.Pending }))
    await renderPart()

    await fireEvent.click(screen.getByTestId('wave-file-request'))
    await flushPromises()
    const send = screen.getByTestId('change-note-send')
    expect(send).toBeDisabled()
    await fireEvent.update(screen.getByTestId('change-note-en'), ' Wave 2024 ')
    await fireEvent.click(send)
    await flushPromises()

    expect(requestRelease).toHaveBeenCalledWith('RKI_PANEL', 'f1', { de: undefined, en: 'Wave 2024' })
    expect(showSuccessMessage).toHaveBeenCalledWith('dataDictionary.requested')
    expect(getAll).toHaveBeenCalledTimes(2)
  })

  it('says when the release request fails', async () => {
    getAll.mockResolvedValue([file()])
    requestRelease.mockRejectedValue(httpError(409))
    await renderPart()

    await fireEvent.click(screen.getByTestId('wave-file-request'))
    await fireEvent.update(screen.getByTestId('change-note-de'), 'Welle 2024')
    await fireEvent.click(screen.getByTestId('change-note-send'))
    await flushPromises()

    expect(showErrorMessage).toHaveBeenCalledWith('dataDictionary.requestFailed')
  })

  it('discards a draft after asking, and does nothing when the question is cancelled', async () => {
    getAll.mockResolvedValue([file()])
    const confirm = vi.spyOn(ElMessageBox, 'confirm')
    await renderPart()

    confirm.mockRejectedValueOnce('cancel')
    await fireEvent.click(screen.getByTestId('wave-file-discard'))
    await flushPromises()
    expect(discard).not.toHaveBeenCalled()

    confirm.mockResolvedValueOnce('confirm' as never)
    await fireEvent.click(screen.getByTestId('wave-file-discard'))
    await flushPromises()
    expect(discard).toHaveBeenCalledWith('RKI_PANEL', 'f1')

    confirm.mockResolvedValueOnce('confirm' as never)
    discard.mockRejectedValueOnce(httpError(409))
    await fireEvent.click(screen.getByTestId('wave-file-discard'))
    await flushPromises()
    expect(showErrorMessage).toHaveBeenCalledWith('dataDictionary.discardFailed')
  })

  it('says when the files cannot be loaded', async () => {
    getAll.mockRejectedValue(httpError(500))
    await renderPart()
    expect(showErrorMessage).toHaveBeenCalledWith('general.errorFetchingData')
  })
})
