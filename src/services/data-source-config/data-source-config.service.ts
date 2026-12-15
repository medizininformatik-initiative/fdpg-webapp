import { ApiClient } from '@/httpClients/api/api.client'
import type {
  IDataSourceConfig,
  IDataSourceConfigCreate,
  IDataSourceConfigUpdate,
  IDataSourceKeyAccount,
  IOfferedDataSource,
  IOfferedDataSourceSearch,
} from '@/types/data-source-config.types'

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

  /** Admin edits the short name, the names and the description. */
  async update(key: string, changes: IDataSourceConfigUpdate): Promise<IDataSourceConfig> {
    const response = await this.apiClient.patch(`${this.basePath}/${encodeURIComponent(key)}`, changes)
    return response.data
  }

  /** Admin changes the key while the data source is in setup; 409 when taken or switched on before. */
  async changeKey(key: string, newKey: string): Promise<IDataSourceConfig> {
    const response = await this.apiClient.patch(`${this.basePath}/${encodeURIComponent(key)}/key`, { key: newKey })
    return response.data
  }

  /** The Keycloak accounts that hold the key in assignedDataSources (Admin). */
  async getAccounts(key: string): Promise<IDataSourceKeyAccount[]> {
    const response = await this.apiClient.get(`${this.basePath}/${encodeURIComponent(key)}/accounts`)
    return response.data
  }

  /** Admin switches the data source on or off for researchers. */
  async setActive(key: string, active: boolean): Promise<IDataSourceConfig> {
    const response = await this.apiClient.patch(`${this.basePath}/${encodeURIComponent(key)}/active`, { active })
    return response.data
  }

  /**
   * The configured data sources researchers can choose on page 1 (FDPG-26), narrowed by the search and "titles only"
   * (FDPG-27). Only the filters that are set go into the query.
   */
  async getOffered(filters: IOfferedDataSourceSearch = {}): Promise<IOfferedDataSource[]> {
    const search = filters.search?.trim()
    const params = {
      ...(search ? { search } : {}),
      ...(search && filters.titlesOnly ? { titlesOnly: true } : {}),
    }
    const response = await this.apiClient.get('/offered-data-sources', { params })
    return response.data
  }

  /** One configured data source as researchers see it, also while paused (404 while researchers cannot see it). */
  async getOfferedOne(key: string): Promise<IOfferedDataSource> {
    const response = await this.apiClient.get(`/offered-data-sources/${encodeURIComponent(key)}`)
    return response.data
  }
}
