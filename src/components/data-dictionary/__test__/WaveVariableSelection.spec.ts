import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/vue'
import ElementPlus, { ElMessageBox } from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import { ref } from 'vue'
import WaveVariableSelection from '@/components/data-dictionary/WaveVariableSelection.vue'
import { useOfferedDataSourcesStore } from '@/stores/offered-data-sources/offered-data-sources.store'
import { VariableMethod, type IOfferedDataSource } from '@/types/data-source-config.types'
import {
  WaveFileStatus,
  type IDictionaryVariable,
  type IResearcherDictionary,
  type IResearcherWaveFileDetail,
  type IWaveSelection,
} from '@/types/data-dictionary.types'

const getDictionary = vi.fn()
const getFile = vi.fn()

vi.mock('@/services/data-dictionary/researcher-dictionary.service', () => ({
  ResearcherDictionaryService: vi.fn().mockImplementation(() => ({ getDictionary, getFile })),
}))

vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({
    t: (key: string, params?: Record<string, unknown>) => (params ? `${key} ${JSON.stringify(params)}` : key),
  })),
}))

const variable = (name: string, questionnaires: string[], overrides: Partial<IDictionaryVariable> = {}) => ({
  name,
  text: `Text ${name}`,
  level1: 'Kapitel',
  level2: 'Thema',
  questionnaires,
  ...overrides,
})

const detail = (id: string, wave: string | null, version: string, variables: IDictionaryVariable[]) =>
  ({
    _id: id,
    wave,
    version,
    status: WaveFileStatus.Released,
    variableCount: variables.length,
    questionnaires: [...new Set(variables.flatMap((x) => x.questionnaires ?? []))].sort(),
    variables,
  }) as IResearcherWaveFileDetail

const file2024 = detail('f24', '2024', '1.1', [
  variable('age', ['A', 'B', 'C', 'D', 'SD'], { categories: [{ value: '1', label: 'jung' }] }),
  variable('gad1', ['A'], { instrument: 'GAD-7', level1: 'Psyche', level2: 'Angst' }),
  variable('phq1', ['B'], { level1: 'Psyche', level2: 'Depression' }),
])
const file2023 = detail('f23', '2023', '1.0', [variable('age', ['A', 'SD'])])

const dictionary = (overrides: Partial<IResearcherDictionary> = {}): IResearcherDictionary => ({
  key: 'RKI_PANEL',
  questionnaireAnsweredByAll: 'SD',
  waves: [file2024, file2023].map(({ variables: _variables, ...file }) => file),
  ...overrides,
})

const offered = (variableMethod: VariableMethod) => ({ key: 'RKI_PANEL', variableMethod }) as IOfferedDataSource

const renderPart = async (selections?: IWaveSelection[], reviewMode = false, method = VariableMethod.B) => {
  const store = useOfferedDataSourcesStore()
  store.configuredByKey = { RKI_PANEL: offered(method) }
  const model = ref<IWaveSelection[] | undefined>(selections)
  const result = render(WaveVariableSelection, {
    props: {
      dataSourceKey: 'RKI_PANEL',
      reviewMode,
      selections: model.value,
      'onUpdate:selections': async (value: IWaveSelection[] | undefined) => {
        model.value = value
        await result.rerender({ selections: value })
      },
    },
    global: { plugins: [ElementPlus] },
  })
  await flushPromises()
  return { ...result, model }
}

const checkboxIn = (testId: string) => within(screen.getByTestId(testId)).getByRole('checkbox')

describe('WaveVariableSelection.vue (FDPG-32)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    getDictionary.mockResolvedValue(dictionary())
    getFile.mockImplementation(async (_key: string, id: string) => ({ f24: file2024, f23: file2023 })[id])
  })

  it('shows nothing for a data source with another method', async () => {
    await renderPart(undefined, false, VariableMethod.A)
    expect(screen.queryByTestId('wave-variables')).not.toBeInTheDocument()
    expect(getDictionary).not.toHaveBeenCalled()
  })

  it('offers the released waves first and no list until a wave is ticked', async () => {
    await renderPart()
    expect(screen.getByTestId('wave-variables-wave-2024')).toHaveTextContent('"version":"1.1"')
    expect(screen.getByTestId('wave-variables-wave-2023')).toBeInTheDocument()
    expect(screen.getByTestId('wave-variables-no-wave')).toBeInTheDocument()
    expect(screen.queryByTestId('wave-variables-list-2024')).not.toBeInTheDocument()
  })

  it('ticks a wave, then a variable, and stores both with the file version', async () => {
    const { model } = await renderPart()
    await fireEvent.click(checkboxIn('wave-variables-wave-2024'))
    await flushPromises()
    expect(model.value).toEqual([{ fileId: 'f24', wave: '2024', version: '1.1', variables: [] }])
    expect(getFile).toHaveBeenCalledWith('RKI_PANEL', 'f24')

    await fireEvent.click(checkboxIn('wave-variables-row-2024-gad1'))
    await flushPromises()
    expect(model.value).toEqual([{ fileId: 'f24', wave: '2024', version: '1.1', variables: ['gad1'] }])
    expect(screen.getByTestId('wave-variables-selected-2024-gad1')).toHaveTextContent('Text gad1')
  })

  it('groups the list under level 1 and level 2, and shows name, questionnaires and instrument', async () => {
    await renderPart([{ fileId: 'f24', wave: '2024', version: '1.1', variables: [] }])
    const list = screen.getByTestId('wave-variables-list-2024')
    expect(
      within(list)
        .getAllByRole('heading', { level: 5 })
        .map((h) => h.textContent?.trim()),
    ).toEqual(['Kapitel', 'Psyche'])
    const row = screen.getByTestId('wave-variables-row-2024-gad1')
    expect(row).toHaveTextContent('gad1')
    expect(row).toHaveTextContent('A')
    expect(row).toHaveTextContent('GAD-7')
  })

  it('finds variables by search and by questionnaire, a variable under each questionnaire it lists', async () => {
    await renderPart([{ fileId: 'f24', wave: '2024', version: '1.1', variables: [] }])
    const search = screen.getByTestId('wave-variables-search')
    await fireEvent.update(search, 'phq')
    await waitFor(() => expect(screen.queryByTestId('wave-variables-row-2024-gad1')).not.toBeInTheDocument())
    expect(screen.getByTestId('wave-variables-row-2024-phq1')).toBeInTheDocument()

    await fireEvent.update(search, 'zzz')
    await waitFor(() => expect(screen.getByTestId('wave-variables-no-match-2024')).toBeInTheDocument())
  })

  it('searches once the researcher stops typing for 200 ms, not on every keystroke', async () => {
    await renderPart([{ fileId: 'f24', wave: '2024', version: '1.1', variables: [] }])
    vi.useFakeTimers()
    try {
      const search = screen.getByTestId('wave-variables-search')
      await fireEvent.update(search, 'p')
      await fireEvent.update(search, 'phq')
      await vi.advanceTimersByTimeAsync(150)
      expect(screen.getByTestId('wave-variables-row-2024-gad1')).toBeInTheDocument()

      await vi.advanceTimersByTimeAsync(50)
      expect(screen.queryByTestId('wave-variables-row-2024-gad1')).not.toBeInTheDocument()
      expect(screen.getByTestId('wave-variables-row-2024-phq1')).toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it('gives each chosen wave an id, for the link of page 9', async () => {
    await renderPart([{ fileId: 'f24', wave: '2024', version: '1.1', variables: [] }])
    expect(screen.getByTestId('wave-variables')).toHaveAttribute('id', 'wave-variables')
    expect(screen.getByTestId('wave-variables-list-2024')).toHaveAttribute('id', 'wave-variables-2024')
  })

  it('warns when the chosen variables share no questionnaire, leaving out the one everyone answered', async () => {
    await renderPart([{ fileId: 'f24', wave: '2024', version: '1.1', variables: ['age', 'gad1'] }])
    expect(screen.queryByTestId('wave-variables-warning-2024')).not.toBeInTheDocument()

    await fireEvent.click(checkboxIn('wave-variables-row-2024-phq1'))
    await flushPromises()
    expect(screen.getByTestId('wave-variables-warning-2024')).toHaveTextContent(
      'proposal.variableSelection_questionnaireWarning',
    )
  })

  it('takes the rule of the data source: without a questionnaire everyone answered, SD counts like any other', async () => {
    getDictionary.mockResolvedValue(dictionary({ questionnaireAnsweredByAll: undefined }))
    await renderPart([{ fileId: 'f23', wave: '2023', version: '1.0', variables: ['age'] }])
    expect(screen.queryByTestId('wave-variables-warning-2023')).not.toBeInTheDocument()
  })

  it('removes a variable with "Remove"', async () => {
    const { model } = await renderPart([{ fileId: 'f24', wave: '2024', version: '1.1', variables: ['age', 'gad1'] }])
    await fireEvent.click(
      within(screen.getByTestId('wave-variables-selected-2024-age')).getByText('proposal.variableSelection_remove'),
    )
    expect(model.value?.[0].variables).toEqual(['gad1'])
  })

  it('asks before removing a wave that has chosen variables, and keeps it on cancel', async () => {
    const confirm = vi.spyOn(ElMessageBox, 'confirm').mockRejectedValueOnce('cancel')
    const { model } = await renderPart([{ fileId: 'f24', wave: '2024', version: '1.1', variables: ['age'] }])
    await fireEvent.click(checkboxIn('wave-variables-wave-2024'))
    await flushPromises()
    expect(confirm).toHaveBeenCalledOnce()
    expect(model.value).toHaveLength(1)
    expect(checkboxIn('wave-variables-wave-2024')).toBeChecked()

    confirm.mockResolvedValueOnce('confirm' as never)
    await fireEvent.click(checkboxIn('wave-variables-wave-2024'))
    await flushPromises()
    expect(model.value).toEqual([])
  })

  it('keeps the file version the application started with after a new release of the wave', async () => {
    getFile.mockImplementation(async (_key: string, id: string) =>
      id === 'f24-old' ? detail('f24-old', '2024', '1.0', [variable('old', ['A'])]) : file2024,
    )
    await renderPart([{ fileId: 'f24-old', wave: '2024', version: '1.0', variables: ['old'] }])
    expect(screen.getByTestId('wave-variables-wave-2024')).toHaveTextContent('"version":"1.0"')
    expect(getFile).toHaveBeenCalledWith('RKI_PANEL', 'f24-old')
    expect(screen.getByTestId('wave-variables-row-2024-old')).toBeInTheDocument()
  })

  it('skips the wave step for a data source without waves', async () => {
    const single = detail('f', null, '2.0', [variable('bmi', ['X1'])])
    getDictionary.mockResolvedValue({ key: 'RKI_PANEL', waves: [single] })
    getFile.mockResolvedValue(single)
    const { model } = await renderPart()
    expect(screen.queryByTestId('wave-variables-waves')).not.toBeInTheDocument()
    await fireEvent.click(checkboxIn('wave-variables-row-none-bmi'))
    expect(model.value).toEqual([{ fileId: 'f', wave: null, version: '2.0', variables: ['bmi'] }])
  })

  it('says so while no wave file is released, and when loading fails', async () => {
    getDictionary.mockResolvedValueOnce({ key: 'RKI_PANEL', waves: [] })
    await renderPart()
    expect(screen.getByTestId('wave-variables-not-released')).toBeInTheDocument()
  })

  it('says so when the dictionary cannot be loaded', async () => {
    getDictionary.mockRejectedValueOnce(new Error('down'))
    await renderPart()
    expect(screen.getByTestId('wave-variables-load-failed')).toBeInTheDocument()
  })

  it('shows the answer options in the details', async () => {
    await renderPart([{ fileId: 'f24', wave: '2024', version: '1.1', variables: [] }])
    await fireEvent.click(
      within(screen.getByTestId('wave-variables-row-2024-age')).getByText('proposal.variableSelection_details'),
    )
    expect(screen.getByTestId('wave-variables-details-age')).toHaveTextContent('jung')
  })

  it('shows the choice only, with wave, file version and texts, in review mode', async () => {
    await renderPart([{ fileId: 'f24', wave: '2024', version: '1.1', variables: ['gad1'] }], true)
    expect(screen.queryByTestId('wave-variables')).not.toBeInTheDocument()
    const summary = screen.getByTestId('wave-selection-summary-2024')
    expect(summary).toHaveTextContent('"version":"1.1"')
    expect(summary).toHaveTextContent('gad1')
    expect(summary).toHaveTextContent('Text gad1')
    expect(getDictionary).not.toHaveBeenCalled()
  })
})
