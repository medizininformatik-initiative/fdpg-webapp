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

/** One problem of the check report; its text is `dataDictionary.problem_<code>`. */
export interface IWaveFileProblem {
  level: ProblemLevel
  code: string
  path?: string
  variable?: string
  params?: Record<string, unknown>
}

/**
 * One variable of a wave file, as the API's model stores it (F3). Texts are German only and never translated;
 * codes, categories and missing values are exactly as the file gives them.
 */
export interface IDictionaryVariable {
  name: string
  title?: string
  description?: string
  /** `title` if the file has one, else `description`. */
  text?: string
  type?: string
  categories?: { value: unknown; label: string }[]
  categoriesOrdered?: boolean
  allowedCodes?: unknown[]
  minimum?: unknown
  maximum?: unknown
  missingValues?: unknown[]
  /** The chapter, the first level of the list. */
  level1?: string
  /** The second and last level of the list. */
  level2?: string
  instrument?: string
  /**
   * The questionnaires the variable belongs to, for example `['A']`; the RKI Panel's core variables list all five,
   * `['A', 'B', 'C', 'D', 'SD']` (TMF/RKI, 14 December 2026). A filter, never a level of the list.
   */
  questionnaires?: string[]
  derivedFrom?: string[]
}

export interface IWaveFileSummary {
  variables: number
  level1: number
  level2: number
  /** Every questionnaire any variable lists, sorted. */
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

/** A released wave file as researchers see it on page 3 (FDPG-32), without its variables. */
export interface IResearcherWaveFile {
  _id: string
  /** `null` for a data source without waves. */
  wave: string | null
  version: string
  packageTitle?: string
  packageDescription?: string
  /** `RETIRED`: a later release of the wave replaced it; applications that chose it keep it. */
  status: WaveFileStatus.Released | WaveFileStatus.Retired
  variableCount: number
  /** Every questionnaire any variable lists, sorted. */
  questionnaires: string[]
}

/** One released wave file with its variables. */
export interface IResearcherWaveFileDetail extends IResearcherWaveFile {
  variables: IDictionaryVariable[]
}

/** The released data dictionary of a Method B data source (`GET /offered-data-sources/:key/dictionary`). */
export interface IResearcherDictionary {
  key: string
  /**
   * The questionnaire every participant answered, set by Admin per data source (FDPG-31), for example `SD` for the
   * RKI Panel. The questionnaire warning leaves out the variables that list it.
   */
  questionnaireAnsweredByAll?: string
  /** The current release of each wave, newest wave first; one entry for a data source without waves. */
  waves: IResearcherWaveFile[]
}

/**
 * The variables an application chose from one wave file (FDPG-32), stored in `configuredDataSources[].waveSelections`.
 * The API fills `wave` and `version` from the file; the application keeps the file it chose from.
 */
export interface IWaveSelection {
  fileId: string
  wave?: string | null
  version?: string
  variables: string[]
}
