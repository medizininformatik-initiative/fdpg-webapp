import { ApiClient } from '@/httpClients/api/api.client'
import type { AxiosInstance } from 'axios'
import type { MockedObject } from 'vitest'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { WithdrawnChoice } from '@/types/data-source-config.types'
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

describe('DataSourceConfigService: data holders and readiness (FDPG-57, FDPG-26)', () => {
  let apiClient: MockedObject<AxiosInstance>
  let service: DataSourceConfigService

  beforeEach(() => {
    apiClient = new ApiClient().client as MockedObject<AxiosInstance>
    vi.clearAllMocks()
    for (const method of ['get', 'post', 'put', 'patch', 'delete'] as const) {
      apiClient[method].mockResolvedValue({ data: {} })
    }
    service = new DataSourceConfigService()
  })

  it('calls the data-holder routes of the data source', async () => {
    await service.getHolders('GEMTEX')
    await service.getHolderCandidates('GEMTEX')
    await service.getHolderPeople('GEMTEX')
    expect(apiClient.get.mock.calls.map(([url]) => url)).toEqual([
      '/data-source-configs/GEMTEX/data-holders',
      '/data-source-configs/GEMTEX/data-holders/candidates',
      '/data-source-configs/GEMTEX/data-holders/people',
    ])

    await service.addHolders('GEMTEX', ['h2'])
    expect(apiClient.post).toHaveBeenCalledWith('/data-source-configs/GEMTEX/data-holders', { dataHolderIds: ['h2'] })

    await service.removeHolder('GEMTEX', 'h2')
    expect(apiClient.delete).toHaveBeenCalledWith('/data-source-configs/GEMTEX/data-holders/h2')

    await service.setHolderPeople('GEMTEX', 'h2', ['k-1'])
    expect(apiClient.put).toHaveBeenCalledWith('/data-source-configs/GEMTEX/data-holders/h2/people', {
      accountIds: ['k-1'],
    })
  })

  it('reads the readiness and sends the withdrawn choice', async () => {
    await service.getReadiness('GEMTEX')
    expect(apiClient.get).toHaveBeenCalledWith('/data-source-configs/GEMTEX/readiness')

    await service.decideWithdrawn('GEMTEX', WithdrawnChoice.Hide)
    expect(apiClient.patch).toHaveBeenCalledWith('/data-source-configs/GEMTEX/withdrawn-decision', {
      choice: WithdrawnChoice.Hide,
    })
  })
})
