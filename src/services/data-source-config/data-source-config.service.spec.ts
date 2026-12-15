import { ApiClient } from '@/httpClients/api/api.client'
import type { AxiosInstance } from 'axios'
import type { MockedObject } from 'vitest'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DataSourceConfigService } from './data-source-config.service'

vi.mock('@/httpClients/api/api.client')

describe('DataSourceConfigService: page 1', () => {
  let apiClient: MockedObject<AxiosInstance>
  let service: DataSourceConfigService

  beforeEach(() => {
    apiClient = new ApiClient().client as MockedObject<AxiosInstance>
    vi.clearAllMocks()
    apiClient.get.mockResolvedValue({ data: [] })
    service = new DataSourceConfigService()
  })

  it('lists the offered data sources without filters (FDPG-26)', async () => {
    await service.getOffered()
    expect(apiClient.get).toHaveBeenCalledWith('/offered-data-sources', { params: {} })
  })

  it('sends the search and "titles only" (FDPG-27)', async () => {
    await service.getOffered({ search: '  nutrition  ', titlesOnly: true })
    expect(apiClient.get).toHaveBeenCalledWith('/offered-data-sources', {
      params: { search: 'nutrition', titlesOnly: true },
    })
  })

  it('leaves out an empty search and "titles only" without a search', async () => {
    await service.getOffered({ search: '   ', titlesOnly: true })
    expect(apiClient.get).toHaveBeenCalledWith('/offered-data-sources', { params: {} })
  })
})
