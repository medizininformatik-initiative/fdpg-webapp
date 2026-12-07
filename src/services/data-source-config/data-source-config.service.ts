import { ApiClient } from '@/httpClients/api/api.client'
import type { IDataSourceConfigKey } from '@/types/data-source-config.types'

export class DataSourceConfigService {
  private basePath = '/data-source-configs'
  private apiClient = new ApiClient().client

  /** The data sources the signed-in DataSourceAdmin configures. */
  async getMine(): Promise<IDataSourceConfigKey[]> {
    const response = await this.apiClient.get(this.basePath)
    return response.data
  }

  /** Opens one data source; the API refuses MII and keys that are not assigned to the account. */
  async getOne(key: string): Promise<IDataSourceConfigKey> {
    const response = await this.apiClient.get(`${this.basePath}/${encodeURIComponent(key)}`)
    return response.data
  }
}
