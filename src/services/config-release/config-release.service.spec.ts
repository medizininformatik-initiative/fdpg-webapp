import { ApiClient } from '@/httpClients/api/api.client'
import { ConfigReleaseStatus } from '@/types/config-release.types'
import type { AxiosInstance } from 'axios'
import type { MockedObject } from 'vitest'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ConfigReleaseService } from './config-release.service'

vi.mock('@/httpClients/api/api.client')

describe('ConfigReleaseService', () => {
  let service: ConfigReleaseService
  let apiClient: MockedObject<AxiosInstance>
  const base = '/config-releases'

  beforeEach(() => {
    apiClient = new ApiClient().client as MockedObject<AxiosInstance>
    vi.clearAllMocks()
    service = new ConfigReleaseService()
  })

  it('lists the requests with the filter as query parameters', async () => {
    apiClient.get.mockResolvedValueOnce({ data: [{ _id: 'r1' }] })

    await expect(service.getAll({ status: ConfigReleaseStatus.Pending })).resolves.toEqual([{ _id: 'r1' }])

    expect(apiClient.get).toHaveBeenCalledWith(base, { params: { status: ConfigReleaseStatus.Pending } })
  })

  it('opens one request with its target', async () => {
    apiClient.get.mockResolvedValueOnce({ data: { _id: 'r1', formVersion: { _id: 'f' } } })

    await expect(service.getOne('r1')).resolves.toEqual({ _id: 'r1', formVersion: { _id: 'f' } })

    expect(apiClient.get).toHaveBeenCalledWith(`${base}/r1`)
  })

  it('releases a request', async () => {
    apiClient.post.mockResolvedValueOnce({ data: { _id: 'r1', releasedVersion: 1 } })

    await expect(service.release('r1')).resolves.toEqual({ _id: 'r1', releasedVersion: 1 })

    expect(apiClient.post).toHaveBeenCalledWith(`${base}/r1/release`)
  })

  it('sends a request back with the reason', async () => {
    apiClient.post.mockResolvedValueOnce({ data: { _id: 'r1' } })

    await service.sendBack('r1', 'Zu wenig')

    expect(apiClient.post).toHaveBeenCalledWith(`${base}/r1/send-back`, { reason: 'Zu wenig' })
  })
})
