import { ApiClient } from '@/httpClients/api/api.client'
import type { IConfigRelease, IConfigReleaseDetail, IConfigReleaseQuery } from '@/types/config-release.types'

/** Admin's "Releases". A DataSourceAdmin reads the requests of its own data sources and decides none. */
export class ConfigReleaseService {
  private basePath = '/config-releases'
  private apiClient = new ApiClient().client

  async getAll(query: IConfigReleaseQuery = {}): Promise<IConfigRelease[]> {
    const response = await this.apiClient.get(this.basePath, { params: query })
    return response.data
  }

  async getOne(id: string): Promise<IConfigReleaseDetail> {
    const response = await this.apiClient.get(`${this.basePath}/${encodeURIComponent(id)}`)
    return response.data
  }

  /** Admin releases: the version gets its number and never changes again. */
  async release(id: string): Promise<IConfigReleaseDetail> {
    const response = await this.apiClient.post(`${this.basePath}/${encodeURIComponent(id)}/release`)
    return response.data
  }

  /** Admin sends the request back; the reason reaches the DataSourceAdmin with it. */
  async sendBack(id: string, reason: string): Promise<IConfigReleaseDetail> {
    const response = await this.apiClient.post(`${this.basePath}/${encodeURIComponent(id)}/send-back`, { reason })
    return response.data
  }
}
