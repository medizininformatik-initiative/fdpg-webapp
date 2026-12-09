import { ApiClient } from '@/httpClients/api/api.client'
import type { IDataHolder, IDataHolderCreate } from '@/types/data-holder.types'

/** Admin's shared list of data holders. */
export class DataHolderService {
  private basePath = '/data-holders'
  private apiClient = new ApiClient().client

  async getAll(): Promise<IDataHolder[]> {
    const response = await this.apiClient.get(this.basePath)
    return response.data
  }

  async create(dataHolder: IDataHolderCreate): Promise<IDataHolder> {
    const response = await this.apiClient.post(this.basePath, dataHolder)
    return response.data
  }
}
