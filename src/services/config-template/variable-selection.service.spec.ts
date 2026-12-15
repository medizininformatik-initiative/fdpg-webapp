import { ApiClient } from '@/httpClients/api/api.client'
import type { AxiosInstance } from 'axios'
import type { MockedObject } from 'vitest'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { VariableSelectionService } from './variable-selection.service'

vi.mock('@/httpClients/api/api.client')

describe('VariableSelectionService', () => {
  let service: VariableSelectionService
  let apiClient: MockedObject<AxiosInstance>
  const base = '/proposals/p1/variable-selection/GEMTEX'

  beforeEach(() => {
    apiClient = new ApiClient().client as MockedObject<AxiosInstance>
    vi.clearAllMocks()
    service = new VariableSelectionService()
  })

  it("reads page 3's part of the application", async () => {
    apiClient.get.mockResolvedValueOnce({ data: { key: 'GEMTEX', outdated: false } })
    await expect(service.get('p1', 'GEMTEX')).resolves.toEqual({ key: 'GEMTEX', outdated: false })
    expect(apiClient.get).toHaveBeenCalledWith(base)
  })

  it('downloads the released template from the researchers’ own route', async () => {
    apiClient.get.mockResolvedValueOnce({ data: new Blob(['x']) })
    await service.downloadTemplate('GEMTEX')
    expect(apiClient.get).toHaveBeenCalledWith('/offered-data-sources/GEMTEX/template/file', {
      responseType: 'blob',
    })
  })

  it('uploads the marked file as multipart form data', async () => {
    const file = new File(['x'], 'marked.xlsx')
    apiClient.post.mockResolvedValueOnce({ data: { key: 'GEMTEX', outdated: false } })

    await service.upload('p1', 'GEMTEX', file)

    const [url, body, config] = apiClient.post.mock.calls[0]
    expect(url).toBe(base)
    expect((body as FormData).get('file')).toBe(file)
    expect(config).toEqual({ headers: { 'Content-Type': 'multipart/form-data' } })
  })

  it('downloads and removes the marked file', async () => {
    apiClient.get.mockResolvedValueOnce({ data: new Blob(['x']) })
    apiClient.delete.mockResolvedValueOnce({ data: { key: 'GEMTEX', outdated: false } })

    await service.download('p1', 'GEMTEX')
    await service.remove('p1', 'GEMTEX')

    expect(apiClient.get).toHaveBeenCalledWith(`${base}/file`, { responseType: 'blob' })
    expect(apiClient.delete).toHaveBeenCalledWith(base)
  })
})
