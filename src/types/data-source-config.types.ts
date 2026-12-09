/** A text in German and English, as written by Admin or a DataSourceAdmin. */
export interface ILocalizedText {
  de?: string
  en?: string
}

/** The one variable method of a configured data source. MII keeps its query file. */
export enum VariableMethod {
  A = 'A',
  B = 'B',
  C = 'C',
}

export enum DataSourceConfigStatus {
  InSetup = 'IN_SETUP',
  Active = 'ACTIVE',
  Paused = 'PAUSED',
}

/** A data source the signed-in DataSourceAdmin configures, identified by its key in assignedDataSources. */
export interface IDataSourceConfigKey {
  key: string
}

/**
 * A configured data source (`GET /data-source-configs`). For a DataSourceAdmin whose key has no record yet,
 * only `key` is set.
 */
export interface IDataSourceConfig extends IDataSourceConfigKey {
  shortName?: string
  name?: ILocalizedText
  description?: ILocalizedText
  hubExternalIdentifier?: string
  variableMethod?: VariableMethod
  firstDataHolderId?: string
  dataHolderIds?: string[]
  status?: DataSourceConfigStatus
  createdAt?: string
}

export interface IDataSourceConfigCreate {
  key: string
  shortName: string
  name: ILocalizedText
  description?: ILocalizedText
  hubExternalIdentifier?: string
  variableMethod: VariableMethod
  firstDataHolderId: string
}
