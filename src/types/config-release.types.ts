import type { ILocalizedText } from './data-source-config.types'

export enum ConfigReleaseKind {
  FormVersion = 'FORM_VERSION',
  Template = 'TEMPLATE',
  WaveFile = 'WAVE_FILE',
}

export enum ConfigReleaseStatus {
  Pending = 'PENDING',
  Released = 'RELEASED',
  SentBack = 'SENT_BACK',
}

/** A request to release a form version, a template or a wave file, and Admin's answer. */
export interface IConfigRelease {
  _id: string
  dataSourceKey: string
  kind: ConfigReleaseKind
  targetId: string
  wave?: string
  status: ConfigReleaseStatus
  changeNote?: ILocalizedText
  requestedBy: string
  requestedAt: string
  decidedBy?: string
  decidedAt?: string
  sendBackReason?: string
  releasedVersion?: number
}

export interface IConfigReleaseQuery {
  status?: ConfigReleaseStatus
  source?: string
}
