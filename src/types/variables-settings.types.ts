import type { ILocalizedText, VariableMethod } from './data-source-config.types'
import type { IVariablesSettings } from './form-definition.types'

/** Which document the page-3 settings come from; the variables page says so in a line. */
export enum VariablesSettingsSource {
  /** The open draft, which a save changes. A sent-back version is the open draft again. */
  Draft = 'DRAFT',
  /** The version that waits for Admin; the settings cannot be changed until it is decided. */
  Pending = 'PENDING',
  /** The newest released version; the next save starts a draft that follows it. */
  Released = 'RELEASED',
  /** The data source has no form yet; the next save creates its draft. */
  None = 'NONE',
}

/** Body of `PUT /data-source-configs/:key/free-text-settings`. */
export interface IVariablesFreeTextSettingsSave {
  methodCDescription?: ILocalizedText
  freeTextLabel?: ILocalizedText
  /** Method A and B: the info text behind the field's "?" (FDPG-61). */
  freeTextInfo?: ILocalizedText
  freeTextRequired?: boolean
}

/** Answer of that route: the settings, the data source's method, and where they stand. */
export interface IVariablesFreeTextSettings extends IVariablesSettings {
  key: string
  variableMethod: VariableMethod
  source: VariablesSettingsSource
  /** Set when the settings come from a released version. */
  version?: number
  /** False while a form version waits for Admin. */
  editable: boolean
  freeTextRequired: boolean
}
