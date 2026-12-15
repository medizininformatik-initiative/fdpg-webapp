import { ApiClient } from '@/httpClients/api/api.client'
import type { IResearcherDictionary, IResearcherWaveFileDetail } from '@/types/data-dictionary.types'

/** The released data dictionary of a Method B data source, as researchers read it on page 3 (FDPG-32). */
export class ResearcherDictionaryService {
  private apiClient = new ApiClient().client

  private basePath(key: string): string {
    return `/offered-data-sources/${encodeURIComponent(key)}/dictionary`
  }

  async getDictionary(key: string): Promise<IResearcherDictionary> {
    const response = await this.apiClient.get(this.basePath(key))
    return response.data
  }

  async getFile(key: string, fileId: string): Promise<IResearcherWaveFileDetail> {
    const response = await this.apiClient.get(`${this.basePath(key)}/${encodeURIComponent(fileId)}`)
    return response.data
  }
}
