import { ApiClient } from '@/httpClients/api/api.client'
import type { IGuideDraft, IGuideDraftSave, IGuideVersion } from '@/types/guide.types'
import axios from 'axios'

/**
 * The guide page (page 2) and the final-check statements (page 9) of applications to configured data sources
 * (FDPG-6). Admin edits and releases them on `/admin/guide`; the wizard reads the released version.
 */
export class GuideService {
  private basePath = '/guide'
  private apiClient = new ApiClient().client

  /** The released version; `undefined` while nothing is released (404). */
  async getCurrent(): Promise<IGuideVersion | undefined> {
    return this.orUndefinedOn404(() => this.apiClient.get(`${this.basePath}/current`))
  }

  /** Admin's draft; `undefined` while there is none (404). */
  async getDraft(): Promise<IGuideDraft | undefined> {
    return this.orUndefinedOn404(() => this.apiClient.get(`${this.basePath}/draft`))
  }

  /** Creates the draft or replaces its content. The API cleans formatted text and returns what it stored. */
  async saveDraft(draft: IGuideDraftSave): Promise<IGuideDraft> {
    const response = await this.apiClient.put(`${this.basePath}/draft`, draft)
    return response.data
  }

  async discardDraft(): Promise<void> {
    await this.apiClient.delete(`${this.basePath}/draft`)
  }

  /** Releases the draft as the next version. */
  async release(): Promise<IGuideVersion> {
    const response = await this.apiClient.post(`${this.basePath}/draft/deploy`)
    return response.data
  }

  private async orUndefinedOn404<T>(call: () => Promise<{ data: T }>): Promise<T | undefined> {
    try {
      return (await call()).data
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        return undefined
      }
      throw error
    }
  }
}
