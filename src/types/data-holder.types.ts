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
}

export interface IDataHolderCreate {
  name: ILocalizedText
  note?: string
  source?: DataHolderSource
  hubExternalIdentifier?: string
}
