import { ApiClient } from '@/httpClients/api/api.client'
import type { IDataSourceConfig, IDataSourceConfigCreate } from '@/types/data-source-config.types'

export class DataSourceConfigService {
  private basePath = '/data-source-configs'
  private apiClient = new ApiClient().client

  /**
   * DataSourceAdmin: the data sources whose keys the account holds (a key without a record has only `key`).
   * Admin: every configured data source.
   */
  async getMine(): Promise<IDataSourceConfig[]> {
    const response = await this.apiClient.get(this.basePath)
    return response.data
  }

  /** Opens one data source; the API refuses MII and keys that are not assigned to the account. */
  async getOne(key: string): Promise<IDataSourceConfig> {
    const response = await this.apiClient.get(`${this.basePath}/${encodeURIComponent(key)}`)
    return response.data
  }

  /** Admin creates a data source from an approved Hub record or by hand. */
  async create(dataSource: IDataSourceConfigCreate): Promise<IDataSourceConfig> {
    const response = await this.apiClient.post(this.basePath, dataSource)
    return response.data
  }
}
