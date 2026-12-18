import { ApiClient } from '@/httpClients/api/api.client'
import type {
  IDataSourceConfig,
  IDataSourceConfigCreate,
  IDataSourceConfigUpdate,
  IDataSourceHolders,
  IDataSourceKeyAccount,
  IDataSourceReadiness,
  IHolderCandidate,
  IHolderPerson,
  IOfferedDataSource,
  IOfferedDataSourceSearch,
  WithdrawnChoice,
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

  /** Admin: "Before researchers see it", the four steps and their state (FDPG-26). */
  async getReadiness(key: string): Promise<IDataSourceReadiness> {
    const response = await this.apiClient.get(`${this.basePath}/${encodeURIComponent(key)}/readiness`)
    return response.data
  }

  /** Admin's choice on a data source whose Hub record was withdrawn: "Keep visible" or "Hide" (FDPG-26). */
  async decideWithdrawn(key: string, choice: WithdrawnChoice): Promise<IDataSourceConfig> {
    const response = await this.apiClient.patch(`${this.basePath}/${encodeURIComponent(key)}/withdrawn-decision`, {
      choice,
    })
    return response.data
  }

  /** The data holders of a data source with their people and the changes (FDPG-57). */
  async getHolders(key: string): Promise<IDataSourceHolders> {
    const response = await this.apiClient.get(`${this.basePath}/${encodeURIComponent(key)}/data-holders`)
    return response.data
  }

  /** The data holders of the shared list that the data source does not have yet. */
  async getHolderCandidates(key: string): Promise<IHolderCandidate[]> {
    const response = await this.apiClient.get(`${this.basePath}/${encodeURIComponent(key)}/data-holders/candidates`)
    return response.data
  }

  /** The accounts "Assign people" offers: DataSourceMember with the key in assignedDataSources. */
  async getHolderPeople(key: string): Promise<IHolderPerson[]> {
    const response = await this.apiClient.get(`${this.basePath}/${encodeURIComponent(key)}/data-holders/people`)
    return response.data
  }

  async addHolders(key: string, dataHolderIds: string[]): Promise<IDataSourceHolders> {
    const response = await this.apiClient.post(`${this.basePath}/${encodeURIComponent(key)}/data-holders`, {
      dataHolderIds,
    })
    return response.data
  }

  /** Removes a further data holder; the first one answers 409. */
  async removeHolder(key: string, holderId: string): Promise<IDataSourceHolders> {
    const response = await this.apiClient.delete(
      `${this.basePath}/${encodeURIComponent(key)}/data-holders/${encodeURIComponent(holderId)}`,
    )
    return response.data
  }

  /** Replaces the people of one data holder. */
  async setHolderPeople(key: string, holderId: string, accountIds: string[]): Promise<IDataSourceHolders> {
    const response = await this.apiClient.put(
      `${this.basePath}/${encodeURIComponent(key)}/data-holders/${encodeURIComponent(holderId)}/people`,
      { accountIds },
    )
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
