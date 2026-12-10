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
  /** Admin only: when the Hub record the data source was made from left the Health Study Hub. */
  hubWithdrawnAt?: string
}

/** Admin edits these; fields left out stay as they are. */
export interface IDataSourceConfigUpdate {
  shortName?: string
  name?: ILocalizedText
  description?: ILocalizedText
}

/** A Keycloak account that holds a data source's key (warning before a key change). */
export interface IDataSourceKeyAccount {
  username: string
  firstName?: string
  lastName?: string
  email?: string
  roles: string[]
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
