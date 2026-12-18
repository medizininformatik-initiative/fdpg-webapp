import { ApiClient } from '@/httpClients/api/api.client'
import type { IConfigTemplate, IVariableGuidance } from '@/types/config-template.types'
import type { ILocalizedText } from '@/types/data-source-config.types'
import type { ITextImage } from '@/types/text-image.types'

/** The Method A template of a data source (`/data-source-configs/:key/templates`). */
export class ConfigTemplateService {
  private apiClient = new ApiClient().client

  private basePath(key: string): string {
    return `/data-source-configs/${encodeURIComponent(key)}/templates`
  }

  private guidancePath(key: string): string {
    return `/data-source-configs/${encodeURIComponent(key)}/variable-guidance`
  }

  async getAll(key: string): Promise<IConfigTemplate[]> {
    const response = await this.apiClient.get(this.basePath(key))
    return response.data
  }

  /** Stores a new version and reads whether it is in FDPG's template format. */
  async upload(key: string, file: File): Promise<IConfigTemplate> {
    const formData = new FormData()
    formData.append('file', file)
    const response = await this.apiClient.post(this.basePath(key), formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return response.data
  }

  async discard(key: string, id: string): Promise<void> {
    await this.apiClient.delete(`${this.basePath(key)}/${encodeURIComponent(id)}`)
  }

  async requestRelease(key: string, id: string, changeNote: ILocalizedText): Promise<IConfigTemplate> {
    const response = await this.apiClient.post(`${this.basePath(key)}/${encodeURIComponent(id)}/release-request`, {
      changeNote,
    })
    return response.data
  }

  /** The file of one version, for the data source and for Admin's review. */
  async download(key: string, id: string): Promise<Blob> {
    const response = await this.apiClient.get(`${this.basePath(key)}/${encodeURIComponent(id)}/file`, {
      responseType: 'blob',
    })
    return response.data
  }

  async getGuidance(key: string): Promise<IVariableGuidance> {
    const response = await this.apiClient.get(this.guidancePath(key))
    return response.data
  }

  /**
   * The guidance applies as soon as it is saved; it goes through no release. The pictures replace the stored ones;
   * none given removes them.
   */
  async saveGuidance(key: string, text: ILocalizedText, images: ITextImage[] = []): Promise<IVariableGuidance> {
    const response = await this.apiClient.put(this.guidancePath(key), {
      text,
      images: images.map((image) => ({ imageId: image.imageId, alt: { de: image.alt?.de, en: image.alt?.en } })),
    })
    return response.data
  }
}
