import { ApiClient } from '@/httpClients/api/api.client'
import type { IVariableSelection } from '@/types/config-template.types'

/** Page 3's Method A part of an application (`/proposals/:id/variable-selection/:key`). */
export class VariableSelectionService {
  private apiClient = new ApiClient().client

  private basePath(proposalId: string, key: string): string {
    return `/proposals/${encodeURIComponent(proposalId)}/variable-selection/${encodeURIComponent(key)}`
  }

  async get(proposalId: string, key: string): Promise<IVariableSelection> {
    const response = await this.apiClient.get(this.basePath(proposalId, key))
    return response.data
  }

  /** The released template, as the researcher downloads it to mark it. */
  async downloadTemplate(key: string): Promise<Blob> {
    const response = await this.apiClient.get(`/offered-data-sources/${encodeURIComponent(key)}/template/file`, {
      responseType: 'blob',
    })
    return response.data
  }

  /** Stores the marked file and records the template version it was made from. */
  async upload(proposalId: string, key: string, file: File): Promise<IVariableSelection> {
    const formData = new FormData()
    formData.append('file', file)
    const response = await this.apiClient.post(this.basePath(proposalId, key), formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return response.data
  }

  async download(proposalId: string, key: string): Promise<Blob> {
    const response = await this.apiClient.get(`${this.basePath(proposalId, key)}/file`, { responseType: 'blob' })
    return response.data
  }

  async remove(proposalId: string, key: string): Promise<IVariableSelection> {
    const response = await this.apiClient.delete(this.basePath(proposalId, key))
    return response.data
  }
}
