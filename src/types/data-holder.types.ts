import type { ILocalizedText } from './data-source-config.types'

export enum DataHolderSource {
  Manual = 'MANUAL',
  HubContributor = 'HUB_CONTRIBUTOR',
  Import = 'IMPORT',
}

/** One entry of Admin's shared list of data holders. */
export interface IDataHolder {
  _id: string
  name: ILocalizedText
  note?: string
  source: DataHolderSource
  hubExternalIdentifier?: string
  /** For an imported data holder: the name of the file. */
  importFileName?: string
  /** For an imported data holder: false when the malware scan did not check the file. */
  importScanned?: boolean
  createdAt?: string
  /** What uses the data holder; one in use cannot be removed. */
  usedBy: IDataHolderUsage
}

export interface IDataHolderUsage {
  /** Keys of the data sources that name it. */
  dataSourceKeys: string[]
  /** Approved Hub records that chose it and have no data source yet. */
  hubRecords: string[]
}

export interface IDataHolderCreate {
  name: ILocalizedText
  note?: string
  source?: DataHolderSource
  hubExternalIdentifier?: string
}

/** What one row of an imported file becomes (FDPG-26). */
export enum DataHolderImportResult {
  New = 'NEW',
  InList = 'IN_LIST',
  RepeatedInFile = 'REPEATED_IN_FILE',
}

export interface IDataHolderImportRow {
  /** Row number in the file; the header is row 1. */
  line: number
  name: ILocalizedText
  note?: string
  result: DataHolderImportResult
}

/** The answer of `POST /data-holders/import`: the preview, or what was imported. */
export interface IDataHolderImport {
  fileName: string
  preview: boolean
  rows: IDataHolderImportRow[]
  added: number
  skipped: number
  truncated: boolean
  scanned: boolean
}
