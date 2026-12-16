import { ApiClient } from '@/httpClients/api/api.client'
import type { ILocalizedText } from '@/types/data-source-config.types'
import type { IBasicField, IFormDefinition, IFormDraftSave, IFormValidationResult } from '@/types/form-definition.types'

/** The application forms of configured data sources. */
export class FormDefinitionService {
  private basePath = '/form-definitions'
  private apiClient = new ApiClient().client

  async getBasicFields(): Promise<IBasicField[]> {
    const response = await this.apiClient.get(`${this.basePath}/basic-fields`)
    return response.data
  }

  /** One released version of the data source's form: the one an application holds (FDPG-7). 404 if unknown. */
  async getVersion(key: string, version: number): Promise<IFormDefinition> {
    const response = await this.apiClient.get(`${this.basePath}/${encodeURIComponent(key)}/versions/${version}`)
    return response.data
  }

  /** The data source's draft; the API answers 404 while there is none. */
  async getDraft(key: string): Promise<IFormDefinition> {
    const response = await this.apiClient.get(`${this.basePath}/${encodeURIComponent(key)}/draft`)
    return response.data
  }

  /** For "Preview as researcher" (FDPG-17): the live version, the one waiting for release and the draft, if any. */
  async getPreviewForms(key: string): Promise<IFormDefinition[]> {
    const response = await this.apiClient.get(`${this.basePath}/${encodeURIComponent(key)}/preview`)
    return response.data
  }

  async saveDraft(key: string, draft: IFormDraftSave): Promise<IFormDefinition> {
    const response = await this.apiClient.put(`${this.basePath}/${encodeURIComponent(key)}/draft`, draft)
    return response.data
  }

  /** "Check for problems". */
  async validateDraft(key: string): Promise<IFormValidationResult> {
    const response = await this.apiClient.post(`${this.basePath}/${encodeURIComponent(key)}/draft/validate`)
    return response.data
  }

  /**
   * "Request release" (FDPG-13): the draft waits for Admin's release (FDPG-60). 409 when the check finds an
   * error; 404 when there is no draft.
   */
  async requestRelease(key: string, changeNote: ILocalizedText): Promise<IFormDefinition> {
    const response = await this.apiClient.post(`${this.basePath}/${encodeURIComponent(key)}/draft/release-request`, {
      changeNote,
    })
    return response.data
  }
}
