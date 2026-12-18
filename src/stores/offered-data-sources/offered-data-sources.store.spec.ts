import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useOfferedDataSourcesStore } from './offered-data-sources.store'
import { DataSourceConfigStatus, VariableMethod, type IOfferedDataSource } from '@/types/data-source-config.types'

const getOffered = vi.fn()
const getOfferedOne = vi.fn()

vi.mock('@/services/data-source-config/data-source-config.service', () => ({
  DataSourceConfigService: vi.fn().mockImplementation(() => ({ getOffered, getOfferedOne })),
}))

const offered = (key: string): IOfferedDataSource => ({
  key,
  shortName: key,
  name: { en: `${key} cohort` },
  variableMethod: VariableMethod.C,
  formVersion: 1,
  status: DataSourceConfigStatus.Active,
  dataHolders: [],
})

describe('the offered data sources store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  })

  it('loads the offered list and starts the results from it (FDPG-26)', async () => {
    getOffered.mockResolvedValue([offered('DIFE')])
    const store = useOfferedDataSourcesStore()

    await store.loadOffered()

    expect(store.offered.map((entry) => entry.key)).toEqual(['DIFE'])
    expect(store.results).toEqual(store.offered)
    expect(store.configuredByKey.DIFE?.key).toBe('DIFE')
  })

  it('keeps the answer of a search (FDPG-27)', async () => {
    getOffered.mockResolvedValue([offered('GEMTEX')])
    const store = useOfferedDataSourcesStore()

    store.markSearchPending()
    expect(store.searching).toBe(true)
    await store.searchOffered({ search: 'texts' })

    expect(getOffered).toHaveBeenCalledWith({ search: 'texts' })
    expect(store.results.map((entry) => entry.key)).toEqual(['GEMTEX'])
    expect(store.searching).toBe(false)
    expect(store.searchFailed).toBe(false)
  })

  it('drops a late answer to an older search', async () => {
    let answerFirst: (value: IOfferedDataSource[]) => void = () => undefined
    getOffered
      .mockReturnValueOnce(new Promise((resolve) => (answerFirst = resolve)))
      .mockResolvedValueOnce([offered('SECOND')])
    const store = useOfferedDataSourcesStore()

    const first = store.searchOffered({ search: 'a' })
    await store.searchOffered({ search: 'ab' })
    answerFirst([offered('FIRST')])
    await first

    expect(store.results.map((entry) => entry.key)).toEqual(['SECOND'])
    expect(store.searching).toBe(false)
  })

  it('drops an answer to an older search once the page changes the search again, and keeps waiting', async () => {
    let answerOld: (value: IOfferedDataSource[]) => void = () => undefined
    getOffered.mockReturnValueOnce(new Promise((resolve) => (answerOld = resolve)))
    const store = useOfferedDataSourcesStore()

    store.markSearchPending()
    const old = store.searchOffered({ search: 'gem' })
    store.markSearchPending()
    answerOld([offered('OLD')])
    await old

    expect(store.results.map((entry) => entry.key)).not.toContain('OLD')
    expect(store.searching).toBe(true)
    expect(store.searchFailed).toBe(false)
  })

  it('keeps an active search when the first load answers after it', async () => {
    let answerLoad: (value: IOfferedDataSource[]) => void = () => undefined
    getOffered
      .mockReturnValueOnce(new Promise((resolve) => (answerLoad = resolve)))
      .mockResolvedValueOnce([offered('GEMTEX')])
    const store = useOfferedDataSourcesStore()

    const load = store.loadOffered()
    store.markSearchPending()
    await store.searchOffered({ search: 'texts' })
    answerLoad([offered('DIFE'), offered('GEMTEX')])
    await load

    expect(store.offered.map((entry) => entry.key)).toEqual(['DIFE', 'GEMTEX'])
    expect(store.results.map((entry) => entry.key)).toEqual(['GEMTEX'])
  })

  it('drops a pending answer once the search is cleared', async () => {
    let answer: (value: IOfferedDataSource[]) => void = () => undefined
    getOffered
      .mockResolvedValueOnce([offered('DIFE')])
      .mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    const store = useOfferedDataSourcesStore()
    await store.loadOffered()

    const pending = store.searchOffered({ search: 'zebrafish' })
    store.clearSearch()
    answer([])
    await pending

    expect(store.results.map((entry) => entry.key)).toEqual(['DIFE'])
    expect(store.searching).toBe(false)
  })

  it('marks a failed search, so the page claims no empty result', async () => {
    getOffered.mockRejectedValue(new Error('down'))
    const store = useOfferedDataSourcesStore()

    await store.searchOffered({ search: 'texts' })

    expect(store.results).toEqual([])
    expect(store.searchFailed).toBe(true)
    expect(store.searching).toBe(false)
  })
})
