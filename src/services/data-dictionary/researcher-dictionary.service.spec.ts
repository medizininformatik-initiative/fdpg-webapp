import { ApiClient } from '@/httpClients/api/api.client'
import type { AxiosInstance } from 'axios'
import type { MockedObject } from 'vitest'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ResearcherDictionaryService } from './researcher-dictionary.service'

vi.mock('@/httpClients/api/api.client')

describe('ResearcherDictionaryService', () => {
  let service: ResearcherDictionaryService
  let apiClient: MockedObject<AxiosInstance>
  const base = '/offered-data-sources/RKI%20PANEL/dictionary'

  beforeEach(() => {
    apiClient = new ApiClient().client as MockedObject<AxiosInstance>
    vi.clearAllMocks()
    service = new ResearcherDictionaryService()
  })

  it('reads the released wave files of a data source, key encoded', async () => {
    apiClient.get.mockResolvedValueOnce({ data: { key: 'RKI PANEL', waves: [] } })
    await expect(service.getDictionary('RKI PANEL')).resolves.toEqual({ key: 'RKI PANEL', waves: [] })
    expect(apiClient.get).toHaveBeenCalledWith(base)
  })

  it('reads one released file with its variables', async () => {
    apiClient.get.mockResolvedValueOnce({ data: { _id: 'f', variables: [] } })
    await expect(service.getFile('RKI PANEL', 'f/1')).resolves.toEqual({ _id: 'f', variables: [] })
    expect(apiClient.get).toHaveBeenCalledWith(`${base}/f%2F1`)
  })
})
