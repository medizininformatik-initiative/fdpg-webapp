import type { ConfigReleaseStatus } from './config-release.types'
import type { ILocalizedText } from './data-source-config.types'
import type { ITextImage } from './text-image.types'

/** Where a template version stands; the API reads it from the template's release requests. */
export enum TemplateStatus {
  Draft = 'DRAFT',
  Pending = 'PENDING',
  SentBack = 'SENT_BACK',
  Released = 'RELEASED',
  Retired = 'RETIRED',
}

export interface IConfigTemplateReleaseRequest {
  _id: string
  status: ConfigReleaseStatus
  changeNote?: ILocalizedText
  requestedAt: string
  decidedAt?: string
  sendBackReason?: string
}

/** One uploaded template version of a Method A data source. */
export interface IConfigTemplate {
  _id: string
  dataSourceKey: string
  fileName: string
  fileSize: number
  mimetype: string
  /** True when the header row carries FDPG's template columns. */
  fdpgFormat: boolean
  columns: string[]
  version?: number
  status: TemplateStatus
  uploadedAt: string
  uploadedBy: string
  releaseRequest?: IConfigTemplateReleaseRequest
}

/** What the data source tells researchers about marking the template. */
export interface IVariableGuidance {
  text?: ILocalizedText
  /** The pictures shown below the text (FDPG-28), each with its alternative text in German and English. */
  images?: ITextImage[]
  updatedAt?: string
  updatedBy?: string
}

/** The released template as a researcher sees it on page 3. */
export interface IOfferedTemplate {
  dataSourceKey: string
  version: number
  fileName: string
  fileSize: number
  mimetype: string
  fdpgFormat: boolean
  columns: string[]
  releasedAt: string
  guidance?: IVariableGuidance
}

/** One row the researcher marked, as their file spelled it. */
export interface IMarkedRow {
  item: string
  description: string
}

/** The marked template an application holds. */
export interface IVariableFile {
  fileName: string
  fileSize: number
  mimetype: string
  /** The template version the file was made from. */
  templateVersion: number
  uploadedAt: string
  /** How many rows the file marks. Absent unless the template is in FDPG's format and the file was read. */
  markedCount?: number
  /** The marked rows, capped by the API; fewer than `markedCount` when the file marks very many. */
  markedRows?: IMarkedRow[]
  /**
   * True only when a malware scan ran on the file and found nothing. False or absent while scanning is off,
   * so page 3 then makes no claim about a scan.
   */
  scanned?: boolean
}

/** Page 3's Method A part: what to download, what was uploaded, and whether it is still current. */
export interface IVariableSelection {
  key: string
  template?: IOfferedTemplate
  file?: IVariableFile
  /** The uploaded file was made from an older template version. A warning, never a refusal. */
  outdated: boolean
}

/**
 * The largest marked file page 3 accepts: 10 MB, as `MAX_VARIABLE_FILE_BYTES` in fdpg-api. The browser checks it
 * before sending, so a file over it is refused by name even where a proxy in front of the API would cut it off
 * without an answer the page can read (17 December 2026).
 */
export const VARIABLE_FILE_LIMIT_BYTES = 10_000_000
