import { ApiClient } from '@/httpClients/api/api.client'
import type { ILocalizedText } from '@/types/data-source-config.types'
import type { IWaveFile, IWaveFileReport } from '@/types/data-dictionary.types'

/** Method B wave files of a data source (`/data-source-configs/:key/wave-files`). */
export class DataDictionaryService {
  private apiClient = new ApiClient().client

  private basePath(key: string): string {
    return `/data-source-configs/${encodeURIComponent(key)}/wave-files`
  }

  async getAll(key: string): Promise<IWaveFile[]> {
    const response = await this.apiClient.get(this.basePath(key))
    return response.data
  }

  async getOne(key: string, id: string): Promise<IWaveFileReport> {
    const response = await this.apiClient.get(`${this.basePath(key)}/${encodeURIComponent(id)}`)
    return response.data
  }

  /** Checks the file at once and stores it with its report, also when the check found an error. */
  async upload(key: string, file: File): Promise<IWaveFileReport> {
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

  async requestRelease(key: string, id: string, changeNote: ILocalizedText): Promise<IWaveFileReport> {
    const response = await this.apiClient.post(`${this.basePath(key)}/${encodeURIComponent(id)}/release-request`, {
      changeNote,
    })
    return response.data
  }
}
