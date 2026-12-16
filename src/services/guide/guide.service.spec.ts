import { ApiClient } from '@/httpClients/api/api.client'
import type { AxiosInstance } from 'axios'
import { AxiosError, AxiosHeaders } from 'axios'
import type { MockedObject } from 'vitest'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GuideService } from './guide.service'

vi.mock('@/httpClients/api/api.client')

const notFound = () =>
  new AxiosError('Not found', 'ERR_BAD_REQUEST', undefined, undefined, {
    status: 404,
    statusText: 'Not Found',
    data: {},
    headers: {},
    config: { headers: new AxiosHeaders() },
  })

describe('GuideService', () => {
  let service: GuideService
  let apiClient: MockedObject<AxiosInstance>

  beforeEach(() => {
    apiClient = new ApiClient().client as MockedObject<AxiosInstance>
    vi.clearAllMocks()
    service = new GuideService()
  })

  it('reads the released version', async () => {
    apiClient.get.mockResolvedValueOnce({ data: { version: 2 } })
    await expect(service.getCurrent()).resolves.toEqual({ version: 2 })
    expect(apiClient.get).toHaveBeenCalledWith('/guide/current')
  })

  it('answers undefined while nothing is released or no draft exists', async () => {
    apiClient.get.mockRejectedValueOnce(notFound())
    await expect(service.getCurrent()).resolves.toBeUndefined()
    apiClient.get.mockRejectedValueOnce(notFound())
    await expect(service.getDraft()).resolves.toBeUndefined()
    expect(apiClient.get).toHaveBeenLastCalledWith('/guide/draft')
  })

  it('passes on any other error', async () => {
    apiClient.get.mockRejectedValueOnce(new Error('network'))
    await expect(service.getCurrent()).rejects.toThrow('network')
  })

  it('uploads a picture of the guide and fetches pictures as blobs (FDPG-6)', async () => {
    const file = new File(['png'], 'steps.png', { type: 'image/png' })
    apiClient.post.mockResolvedValueOnce({ data: { imageId: 'i' } })
    apiClient.get.mockResolvedValueOnce({ data: new Blob(['png']) })

    await expect(service.uploadImage(file)).resolves.toEqual({ imageId: 'i' })
    await service.getImage('a/b')

    const [path, body] = apiClient.post.mock.calls[0]
    expect(path).toBe('/guide/images')
    expect((body as FormData).get('file')).toBe(file)
    expect(apiClient.get).toHaveBeenCalledWith('/guide/images/a%2Fb', { responseType: 'blob' })
  })

  it('saves, discards and releases the draft', async () => {
    const draft = { blocks: [], statements: [] }
    apiClient.put.mockResolvedValueOnce({ data: { ...draft, problems: [] } })
    apiClient.post.mockResolvedValueOnce({ data: { version: 3 } })

    await expect(service.saveDraft(draft)).resolves.toEqual({ ...draft, problems: [] })
    await service.discardDraft()
    await expect(service.release()).resolves.toEqual({ version: 3 })

    expect(apiClient.put).toHaveBeenCalledWith('/guide/draft', draft)
    expect(apiClient.delete).toHaveBeenCalledWith('/guide/draft')
    expect(apiClient.post).toHaveBeenCalledWith('/guide/draft/deploy')
  })
})
