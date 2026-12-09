import { ApiClient } from '@/httpClients/api/api.client'
import type { IConfigRelease, IConfigReleaseQuery } from '@/types/config-release.types'

/** Admin's "Releases". */
export class ConfigReleaseService {
  private basePath = '/config-releases'
  private apiClient = new ApiClient().client

  async getAll(query: IConfigReleaseQuery = {}): Promise<IConfigRelease[]> {
    const response = await this.apiClient.get(this.basePath, { params: query })
    return response.data
  }

  async getOne(id: string): Promise<IConfigRelease> {
    const response = await this.apiClient.get(`${this.basePath}/${encodeURIComponent(id)}`)
    return response.data
  }
}
