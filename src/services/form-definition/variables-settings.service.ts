import { ApiClient } from '@/httpClients/api/api.client'
import type { IVariablesFreeTextSettings, IVariablesFreeTextSettingsSave } from '@/types/variables-settings.types'

/**
 * The page-3 settings of the free-text field (`/data-source-configs/:key/free-text-settings`). They travel
 * with the form version, so a save writes them into the form draft.
 */
export class VariablesSettingsService {
  private apiClient = new ApiClient().client

  private path(key: string): string {
    return `/data-source-configs/${encodeURIComponent(key)}/free-text-settings`
  }

  async get(key: string): Promise<IVariablesFreeTextSettings> {
    const response = await this.apiClient.get(this.path(key))
    return response.data
  }

  /** "Save in the draft". The API answers 409 while a form version waits for Admin. */
  async save(key: string, settings: IVariablesFreeTextSettingsSave): Promise<IVariablesFreeTextSettings> {
    const response = await this.apiClient.put(this.path(key), settings)
    return response.data
  }
}
