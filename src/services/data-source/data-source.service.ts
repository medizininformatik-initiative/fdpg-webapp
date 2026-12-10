import { ApiClient } from '@/httpClients/api/api.client'
import type {
  IDataSource,
  IDataSourcePaginatedResult,
  IDataSourceSearchParams,
  ISyncStatus,
  IUpdateStatusPayload,
} from '@/types/data-source.types'

/** Admin's Health Study Hub records (F1, page "Records"). */
export class DataSourceService {
  private basePath = '/data-sources'
  private apiClient = new ApiClient().client

  async searchOverview(params: IDataSourceSearchParams): Promise<IDataSourcePaginatedResult> {
    const response = await this.apiClient.get(`${this.basePath}/overview/search`, { params })
    return response.data
  }

  async getByExternalIdentifier(externalIdentifier: string): Promise<IDataSource> {
    const response = await this.apiClient.get(`${this.basePath}/external/${encodeURIComponent(externalIdentifier)}`)
    return response.data
  }

  /** Approves a pending record with at least one data holder from the list. */
  async updateStatus(externalIdentifier: string, payload: IUpdateStatusPayload): Promise<void> {
    await this.apiClient.patch(`${this.basePath}/${encodeURIComponent(externalIdentifier)}/status`, payload)
  }

  async triggerSync(): Promise<{ message: string; startedAt: Date }> {
    const response = await this.apiClient.post(`${this.basePath}/sync`)
    return response.data
  }

  async getSyncStatus(): Promise<ISyncStatus> {
    const response = await this.apiClient.get(`${this.basePath}/sync/status`)
    return response.data
  }

  async catch(error: any) {
    if (error.response) {
      const status = error.response.status
      let errorData = error.response.data
      if (errorData instanceof Blob) {
        try {
          const text = await errorData.text()
          errorData = JSON.parse(text)
        } catch (parseError) {
          console.warn('Could not parse error response as JSON:', parseError)
        }
      }
      const errorMessage = errorData?.message || errorData?.error || `Request failed with status ${status}`
      throw new Error(errorMessage)
    } else {
      throw new Error(error.message || 'An unexpected error occurred')
    }
  }
}
