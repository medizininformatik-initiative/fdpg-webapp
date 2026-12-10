import { ApiClient } from '@/httpClients/api/api.client'
import type { AxiosInstance } from 'axios'
import type { MockedObject } from 'vitest'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DataDictionaryService } from './data-dictionary.service'

vi.mock('@/httpClients/api/api.client')

describe('DataDictionaryService', () => {
  let service: DataDictionaryService
  let apiClient: MockedObject<AxiosInstance>
  const base = '/data-source-configs/RKI%20PANEL/wave-files'

  beforeEach(() => {
    apiClient = new ApiClient().client as MockedObject<AxiosInstance>
    vi.clearAllMocks()
    service = new DataDictionaryService()
  })

  it('lists the wave files of a data source, key encoded', async () => {
    apiClient.get.mockResolvedValueOnce({ data: [{ _id: 'f' }] })
    await expect(service.getAll('RKI PANEL')).resolves.toEqual([{ _id: 'f' }])
    expect(apiClient.get).toHaveBeenCalledWith(base)
  })

  it('opens one file with its report', async () => {
    apiClient.get.mockResolvedValueOnce({ data: { _id: 'f', problems: [] } })
    await expect(service.getOne('RKI PANEL', 'f')).resolves.toEqual({ _id: 'f', problems: [] })
    expect(apiClient.get).toHaveBeenCalledWith(`${base}/f`)
  })

  it('uploads the file as multipart form data', async () => {
    const file = new File(['{}'], 'panel.json', { type: 'application/json' })
    apiClient.post.mockResolvedValueOnce({ data: { _id: 'f' } })

    await expect(service.upload('RKI PANEL', file)).resolves.toEqual({ _id: 'f' })

    const [url, body, config] = apiClient.post.mock.calls[0]
    expect(url).toBe(base)
    expect((body as FormData).get('file')).toBe(file)
    expect(config).toEqual({ headers: { 'Content-Type': 'multipart/form-data' } })
  })

  it('discards a file', async () => {
    apiClient.delete.mockResolvedValueOnce({})
    await service.discard('RKI PANEL', 'f')
    expect(apiClient.delete).toHaveBeenCalledWith(`${base}/f`)
  })

  it('requests the release with the change note', async () => {
    apiClient.post.mockResolvedValueOnce({ data: { _id: 'f', status: 'PENDING' } })
    await expect(service.requestRelease('RKI PANEL', 'f', { en: 'Wave 2024' })).resolves.toEqual({
      _id: 'f',
      status: 'PENDING',
    })
    expect(apiClient.post).toHaveBeenCalledWith(`${base}/f/release-request`, { changeNote: { en: 'Wave 2024' } })
  })
})
