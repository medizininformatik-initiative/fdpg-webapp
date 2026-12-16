import { ApiClient } from '@/httpClients/api/api.client'
import type { ITextImageUploaded } from '@/types/text-image.types'

/**
 * The pictures of the guidance for researchers (FDPG-28); the guide's own pictures go through `GuideService`. The
 * API takes a bearer token, which an `<img>` cannot send, so every picture is fetched as a blob and shown through
 * an object URL (`FdpgTextImage.vue`).
 */
export class TextImageService {
  private apiClient = new ApiClient().client

  private guidanceImagesPath(key: string): string {
    return `/data-source-configs/${encodeURIComponent(key)}/variable-guidance/images`
  }

  /** A DataSourceAdmin or Admin uploads a picture for the guidance of a Method A data source. */
  async uploadGuidanceImage(key: string, file: File): Promise<ITextImageUploaded> {
    return this.upload(this.guidanceImagesPath(key), file)
  }

  /** A picture uploaded for the guidance, saved or not, for the editor. */
  async getGuidanceImage(key: string, imageId: string): Promise<Blob> {
    return this.blob(`${this.guidanceImagesPath(key)}/${encodeURIComponent(imageId)}`)
  }

  /** A picture of the saved guidance, as researchers see it on page 3. */
  async getOfferedGuidanceImage(key: string, imageId: string): Promise<Blob> {
    return this.blob(`/offered-data-sources/${encodeURIComponent(key)}/guidance-images/${encodeURIComponent(imageId)}`)
  }

  private async upload(path: string, file: File): Promise<ITextImageUploaded> {
    const formData = new FormData()
    formData.append('file', file)
    const response = await this.apiClient.post(path, formData, { headers: { 'Content-Type': 'multipart/form-data' } })
    return response.data
  }

  private async blob(path: string): Promise<Blob> {
    const response = await this.apiClient.get(path, { responseType: 'blob' })
    return response.data
  }
}
