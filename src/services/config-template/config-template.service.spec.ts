import { ApiClient } from '@/httpClients/api/api.client'
import type { AxiosInstance } from 'axios'
import type { MockedObject } from 'vitest'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ConfigTemplateService } from './config-template.service'

vi.mock('@/httpClients/api/api.client')

describe('ConfigTemplateService', () => {
  let service: ConfigTemplateService
  let apiClient: MockedObject<AxiosInstance>
  const base = '/data-source-configs/GEM%20TEX/templates'

  beforeEach(() => {
    apiClient = new ApiClient().client as MockedObject<AxiosInstance>
    vi.clearAllMocks()
    service = new ConfigTemplateService()
  })

  it('lists the template versions of a data source, key encoded', async () => {
    apiClient.get.mockResolvedValueOnce({ data: [{ _id: 't' }] })
    await expect(service.getAll('GEM TEX')).resolves.toEqual([{ _id: 't' }])
    expect(apiClient.get).toHaveBeenCalledWith(base)
  })

  it('uploads the template as multipart form data', async () => {
    const file = new File(['x'], 'variables.xlsx', { type: 'text/csv' })
    apiClient.post.mockResolvedValueOnce({ data: { _id: 't' } })

    await expect(service.upload('GEM TEX', file)).resolves.toEqual({ _id: 't' })

    const [url, body, config] = apiClient.post.mock.calls[0]
    expect(url).toBe(base)
    expect((body as FormData).get('file')).toBe(file)
    expect(config).toEqual({ headers: { 'Content-Type': 'multipart/form-data' } })
  })

  it('discards a version', async () => {
    apiClient.delete.mockResolvedValueOnce({})
    await service.discard('GEM TEX', 't')
    expect(apiClient.delete).toHaveBeenCalledWith(`${base}/t`)
  })

  it('requests the release with the change note', async () => {
    apiClient.post.mockResolvedValueOnce({ data: { _id: 't', status: 'PENDING' } })
    await service.requestRelease('GEM TEX', 't', { en: 'First template' })
    expect(apiClient.post).toHaveBeenCalledWith(`${base}/t/release-request`, { changeNote: { en: 'First template' } })
  })

  it('downloads one version as a blob', async () => {
    apiClient.get.mockResolvedValueOnce({ data: new Blob(['x']) })
    await service.download('GEM TEX', 't')
    expect(apiClient.get).toHaveBeenCalledWith(`${base}/t/file`, { responseType: 'blob' })
  })

  it('reads and replaces the guidance, which goes through no release', async () => {
    apiClient.get.mockResolvedValueOnce({ data: { text: { en: 'Mark the rows' } } })
    apiClient.put.mockResolvedValueOnce({ data: { text: { en: 'Mark the rows' } } })

    await service.getGuidance('GEM TEX')
    await service.saveGuidance('GEM TEX', { en: 'Mark the rows' })

    expect(apiClient.get).toHaveBeenCalledWith('/data-source-configs/GEM%20TEX/variable-guidance')
    expect(apiClient.put).toHaveBeenCalledWith('/data-source-configs/GEM%20TEX/variable-guidance', {
      text: { en: 'Mark the rows' },
      images: [],
    })
  })

  it('saves the pictures of the guidance with their alternative text only (FDPG-28)', async () => {
    apiClient.put.mockResolvedValueOnce({ data: {} })

    await service.saveGuidance('GEMTEX', {}, [
      { imageId: 'i-1', alt: { de: 'Bild', en: 'Picture' }, extra: 'dropped' } as never,
    ])

    expect(apiClient.put).toHaveBeenCalledWith('/data-source-configs/GEMTEX/variable-guidance', {
      text: {},
      images: [{ imageId: 'i-1', alt: { de: 'Bild', en: 'Picture' } }],
    })
  })
})
