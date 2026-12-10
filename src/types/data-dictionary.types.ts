import type { ConfigReleaseStatus } from './config-release.types'
import type { ILocalizedText } from './data-source-config.types'

/** Where a wave file stands; the API reads it from the file's release requests. */
export enum WaveFileStatus {
  Draft = 'DRAFT',
  Pending = 'PENDING',
  SentBack = 'SENT_BACK',
  Released = 'RELEASED',
  Retired = 'RETIRED',
}

export enum ProblemLevel {
  Error = 'ERROR',
  Warning = 'WARNING',
}

/** One problem of the check report; its text is `dataDictionary.problem.<code>`. */
export interface IWaveFileProblem {
  level: ProblemLevel
  code: string
  path?: string
  variable?: string
  params?: Record<string, unknown>
}

export interface IWaveFileSummary {
  variables: number
  level1: number
  level2: number
  questionnaires: string[]
  errors: number
  warnings: number
}

export interface IWaveFileChanges {
  againstFileId: string
  againstVersion?: string
  added: string[]
  removed: string[]
  changed: string[]
}

export interface IWaveFileReleaseRequest {
  _id: string
  status: ConfigReleaseStatus
  changeNote?: ILocalizedText
  requestedAt: string
  decidedAt?: string
  sendBackReason?: string
}

/** One file of a Method B data dictionary (one file per wave), without its variables. */
export interface IWaveFile {
  _id: string
  dataSourceKey: string
  readable: boolean
  wave: string | null
  version?: string
  packageName?: string
  packageTitle?: string
  status: WaveFileStatus
  summary: IWaveFileSummary
  fileName: string
  fileSize: number
  uploadedAt: string
  releaseRequest?: IWaveFileReleaseRequest
}

/** One file with its check report. */
export interface IWaveFileReport extends IWaveFile {
  problems: IWaveFileProblem[]
  changes?: IWaveFileChanges
}
