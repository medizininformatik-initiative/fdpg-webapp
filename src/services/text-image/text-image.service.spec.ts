import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TextImageService } from './text-image.service'

const apiClient = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/httpClients/api/api.client', () => ({
  ApiClient: vi.fn().mockImplementation(() => ({ client: apiClient })),
}))

describe('TextImageService (FDPG-6, FDPG-28)', () => {
  const service = new TextImageService()
  const file = new File(['png'], 'steps.png', { type: 'image/png' })

  beforeEach(() => {
    vi.clearAllMocks()
    apiClient.post.mockResolvedValue({ data: { imageId: 'i' } })
    apiClient.get.mockResolvedValue({ data: new Blob(['png']) })
  })

  it('uploads a guidance picture under the data source, as a form with one file', async () => {
    await expect(service.uploadGuidanceImage('GEM TEX', file)).resolves.toEqual({ imageId: 'i' })
    const [path, body] = apiClient.post.mock.calls[0]
    expect(path).toBe('/data-source-configs/GEM%20TEX/variable-guidance/images')
    expect((body as FormData).get('file')).toBe(file)
  })

  it('fetches each kind of picture as a blob from its own route', async () => {
    await service.getGuidanceImage('GEMTEX', 'i')
    await service.getOfferedGuidanceImage('GEMTEX', 'i')

    expect(apiClient.get.mock.calls).toEqual([
      ['/data-source-configs/GEMTEX/variable-guidance/images/i', { responseType: 'blob' }],
      ['/offered-data-sources/GEMTEX/guidance-images/i', { responseType: 'blob' }],
    ])
  })
})
