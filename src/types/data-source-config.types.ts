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
  /** Method B only (FDPG-31): the questionnaire every participant answered; the questionnaire warning leaves it out. */
  questionnaireAnsweredByAll?: string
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
  /** Method B only (FDPG-31); an empty text removes it. */
  questionnaireAnsweredByAll?: string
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

/** What Admin must still do before researchers can choose the data source (answer 409 of the "Active" switch). */
export enum ReadinessItem {
  DataSourceAdminAccount = 'DATA_SOURCE_ADMIN_ACCOUNT',
  VariablesReleased = 'VARIABLES_RELEASED',
  FormVersionReleased = 'FORM_VERSION_RELEASED',
}

/** A text of the Hub record in one language. */
export interface IHubRecordText {
  language: string
  value: string
}

/** The search of page 1 (`GET /offered-data-sources`, FDPG-27); the page applies the data-holder filter itself. */
export interface IOfferedDataSourceSearch {
  search?: string
  titlesOnly?: boolean
}

/** A configured data source as researchers see it on page 1 (`GET /offered-data-sources`, FDPG-26). */
export interface IOfferedDataSource {
  key: string
  shortName: string
  name: ILocalizedText
  description?: ILocalizedText
  variableMethod: VariableMethod
  /** The released form version a new application starts with. */
  formVersion: number
  status: DataSourceConfigStatus
  dataHolders: { _id: string; name: ILocalizedText }[]
  hubRecord?: {
    externalIdentifier: string
    titles: IHubRecordText[]
    descriptions: IHubRecordText[]
    keywords: string[]
  }
}
