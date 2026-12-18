import { ApiClient } from '@/httpClients/api/api.client'
import type { ILocalizedText } from '@/types/data-source-config.types'
import type { IBasicField, IFormDefinition, IFormDraftSave, IFormValidationResult } from '@/types/form-definition.types'
import type { IFormGuideTextsSave } from '@/types/guide.types'
import type { ITextImageUploaded } from '@/types/text-image.types'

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

  /** FDPG-6: replaces the draft's notes (page 2) and statements (page 9). New statements get their id. */
  async saveGuideTexts(key: string, texts: IFormGuideTextsSave): Promise<IFormDefinition> {
    const response = await this.apiClient.put(`${this.basePath}/${encodeURIComponent(key)}/draft/guide-texts`, texts)
    return response.data
  }

  /** FDPG-6: "Add picture" in the notes. PNG, JPEG or SVG, at most 2 MB. */
  async uploadNotesImage(key: string, file: File): Promise<ITextImageUploaded> {
    const formData = new FormData()
    formData.append('file', file)
    const response = await this.apiClient.post(`${this.basePath}/${encodeURIComponent(key)}/notes-images`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return response.data
  }

  /** FDPG-6: a picture uploaded for the notes, for the editor, the preview and Admin's release review. */
  async getNotesImage(key: string, imageId: string): Promise<Blob> {
    const response = await this.apiClient.get(
      `${this.basePath}/${encodeURIComponent(key)}/notes-images/${encodeURIComponent(imageId)}`,
      { responseType: 'blob' },
    )
    return response.data
  }

  /** FDPG-6: a picture of a released version's notes, as page 2 of an application shows it. */
  async getReleasedNotesImage(key: string, version: number, imageId: string): Promise<Blob> {
    const response = await this.apiClient.get(
      `${this.basePath}/${encodeURIComponent(key)}/versions/${version}/notes-images/${encodeURIComponent(imageId)}`,
      { responseType: 'blob' },
    )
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
