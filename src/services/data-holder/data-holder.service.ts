import { ApiClient } from '@/httpClients/api/api.client'
import type { IDataHolder, IDataHolderCreate, IDataHolderImport } from '@/types/data-holder.types'

/** Admin's shared list of data holders. */
export class DataHolderService {
  private basePath = '/data-holders'
  private apiClient = new ApiClient().client

  async getAll(): Promise<IDataHolder[]> {
    const response = await this.apiClient.get(this.basePath)
    return response.data
  }

  /**
   * Adds a data holder. Taken over from a Hub contributor, the API returns the existing entry when the list
   * already has the organisation; by hand, a name already in the list answers 409.
   */
  async create(dataHolder: IDataHolderCreate): Promise<IDataHolder> {
    const response = await this.apiClient.post(this.basePath, dataHolder)
    return response.data
  }

  /** Removes a data holder nothing uses; one in use answers 409. */
  async remove(id: string): Promise<void> {
    await this.apiClient.delete(`${this.basePath}/${encodeURIComponent(id)}`)
  }

  /**
   * Imports data holders from a spreadsheet (.xlsx or .csv, FDPG-26). With `preview` the API reads the file and
   * stores nothing.
   */
  async import(file: File, preview: boolean): Promise<IDataHolderImport> {
    const formData = new FormData()
    formData.append('file', file)
    const response = await this.apiClient.post(`${this.basePath}/import`, formData, {
      params: { preview },
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return response.data
  }
}
