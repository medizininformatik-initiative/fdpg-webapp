import type { IConfigTemplate } from './config-template.types'
import type { IWaveFileChanges, IWaveFileProblem, IWaveFileSummary } from './data-dictionary.types'
import type { ILocalizedText } from './data-source-config.types'
import type { IFormDefinition } from './form-definition.types'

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
  /** The requester's user id. */
  requestedBy: string
  /** The requester's name; absent on requests made before the API stored it. */
  requestedByName?: string
  requestedAt: string
  decidedBy?: string
  decidedByName?: string
  decidedAt?: string
  sendBackReason?: string
  releasedVersion?: number
  /** The number a release would have given a form version or a template that Admin sent back. */
  sentBackVersion?: number
  /** The number a release would give now. Form versions and templates only. */
  nextVersion?: number
  /** A wave file's own version, which a release does not change; a template's version once it is released. */
  targetVersion?: string
  /** The file name of a wave file or a template. */
  targetName?: string
  targetVariables?: number
  /** The target was discarded or replaced after the request was made. */
  targetMissing?: boolean
  /** The check of the target found an error, so Admin cannot release it. */
  blocked?: boolean
}

/** The wave file behind a WAVE_FILE request, with the check report. */
export interface IConfigReleaseWaveFile {
  _id: string
  readable: boolean
  wave: string | null
  version?: string
  packageTitle?: string
  summary: IWaveFileSummary
  fileName: string
  fileSize: number
  uploadedAt: string
  problems: IWaveFileProblem[]
  changes?: IWaveFileChanges
}

/** One request with the target Admin reviews. */
export interface IConfigReleaseDetail extends IConfigRelease {
  formVersion?: IFormDefinition
  waveFile?: IConfigReleaseWaveFile
  template?: IConfigTemplate
}

export interface IConfigReleaseQuery {
  status?: ConfigReleaseStatus
  source?: string
}
