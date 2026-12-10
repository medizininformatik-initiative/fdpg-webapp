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
