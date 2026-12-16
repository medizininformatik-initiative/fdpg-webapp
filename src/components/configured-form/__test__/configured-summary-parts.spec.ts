import { createPinia, setActivePinia } from 'pinia'
import { loadConfiguredSummaryParts } from '../configured-summary-parts'
import { loadReleasedForm } from '../released-forms'
import { useOfferedDataSourcesStore } from '@/stores/offered-data-sources/offered-data-sources.store'
import { VariableSelectionService } from '@/services/config-template/variable-selection.service'
import { VariableMethod } from '@/types/data-source-config.types'

vi.mock('../released-forms', () => ({ loadReleasedForm: vi.fn() }))
vi.mock('@/services/config-template/variable-selection.service', () => ({
  VariableSelectionService: vi.fn(),
}))

const form = {
  basicFields: [{ key: 'projectDuration', enabled: false, required: false }],
  elements: [{ fieldId: 'q1', page: 4, order: 0 }],
  variables: { freeTextRequired: true },
  state: 'RELEASED',
  version: 2,
}

describe('loadConfiguredSummaryParts (review finding B4)', () => {
  const getSelection = vi.fn()
  let store: ReturnType<typeof useOfferedDataSourcesStore>

  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    store = useOfferedDataSourcesStore()
    vi.mocked(VariableSelectionService).mockImplementation(() => ({ get: getSelection }) as any)
    vi.mocked(loadReleasedForm).mockResolvedValue(form as any)
  })

  const offer = (variableMethod: VariableMethod) => {
    vi.spyOn(store, 'loadOne').mockImplementation(async (key: string) => {
      store.configuredByKey[key] = { key, shortName: 'GeMTeX', name: { en: 'GeMTeX cohort' }, variableMethod } as any
    })
  }

  it('returns nothing for an application without configured parts', async () => {
    expect(await loadConfiguredSummaryParts('p1', undefined)).toEqual([])
    expect(loadReleasedForm).not.toHaveBeenCalled()
  })

  it('builds each part from the form version it holds, its data source and the marked file of Method A', async () => {
    offer(VariableMethod.A)
    getSelection.mockResolvedValue({ key: 'GEMTEX', outdated: false, file: { fileName: 'marked.csv' } })

    const parts = await loadConfiguredSummaryParts('p1', [
      { key: 'GEMTEX', formVersion: 2, answers: { q1: 'x' }, variableText: 'Age' },
    ])

    expect(loadReleasedForm).toHaveBeenCalledWith('GEMTEX', 2)
    expect(getSelection).toHaveBeenCalledWith('p1', 'GEMTEX')
    expect(parts).toEqual([
      {
        key: 'GEMTEX',
        formVersion: 2,
        shortName: 'GeMTeX',
        name: { en: 'GeMTeX cohort' },
        variableMethod: VariableMethod.A,
        form: { basicFields: form.basicFields, elements: form.elements, variables: form.variables },
        variableFileName: 'marked.csv',
        answers: { q1: 'x' },
        variableText: 'Age',
      },
    ])
  })

  it('does not ask for a marked file with Method B or C', async () => {
    offer(VariableMethod.C)
    const [part] = await loadConfiguredSummaryParts('p1', [{ key: 'GEMTEX', formVersion: 2 }])
    expect(getSelection).not.toHaveBeenCalled()
    expect(part.variableFileName).toBeUndefined()
  })

  it('leaves out what it cannot read, so the page still shows', async () => {
    offer(VariableMethod.A)
    vi.mocked(loadReleasedForm).mockRejectedValue(new Error('404'))
    getSelection.mockRejectedValue(new Error('403'))

    const [part] = await loadConfiguredSummaryParts('p1', [{ key: 'GEMTEX', formVersion: 2 }])

    expect(part.form).toBeUndefined()
    expect(part.variableFileName).toBeUndefined()
    expect(part.shortName).toBe('GeMTeX')
  })

  it('keeps the key alone when the data source record cannot be read', async () => {
    vi.spyOn(store, 'loadOne').mockResolvedValue(undefined)
    const [part] = await loadConfiguredSummaryParts('p1', [{ key: 'GONE', formVersion: 1 }])
    expect(part).toMatchObject({ key: 'GONE', shortName: undefined, name: undefined, variableMethod: undefined })
    expect(getSelection).not.toHaveBeenCalled()
  })
})
