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
  /** Admin only: the choice Admin made once the Hub record was withdrawn (FDPG-26). */
  withdrawnDecision?: IWithdrawnDecision
}

/** Admin's choice once a data source's Hub record left the Health Study Hub (FDPG-26). */
export enum WithdrawnChoice {
  KeepVisible = 'KEEP_VISIBLE',
  Hide = 'HIDE',
}

export interface IWithdrawnDecision {
  choice: WithdrawnChoice
  at: string
  byName?: string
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

/** The state of one step of "Before researchers see it" (FDPG-26). */
export enum ReadinessState {
  Done = 'DONE',
  Missing = 'MISSING',
  /** Keycloak could not be read. */
  Unknown = 'UNKNOWN',
}

/** The last step of "Before researchers see it": Admin's "Active" switch. */
export const READINESS_ACTIVE = 'ACTIVE'

export interface IReadinessStep {
  item: ReadinessItem | typeof READINESS_ACTIVE
  state: ReadinessState
}

/** "Before researchers see it" of one data source (`GET /data-source-configs/{key}/readiness`). */
export interface IDataSourceReadiness {
  steps: IReadinessStep[]
  /** False for Method C, which needs no released template or data dictionary. */
  variablesNeeded: boolean
}

/** What an entry under "Changes" records (FDPG-57). */
export enum DataSourceChangeAction {
  First = 'FIRST',
  Added = 'ADDED',
  Removed = 'REMOVED',
  People = 'PEOPLE',
  WithdrawnKeepVisible = 'WITHDRAWN_KEEP_VISIBLE',
  WithdrawnHide = 'WITHDRAWN_HIDE',
}

/** An account "Assign people" offers: role DataSourceMember and the data source's key in assignedDataSources. */
export interface IHolderPerson {
  id: string
  username: string
  firstName?: string
  lastName?: string
  email?: string
  /** False when the account no longer has the role or the key; the mapping stays until someone changes it. */
  hasAccess: boolean
}

/** One data holder of a data source with its people. */
export interface IDataSourceHolder {
  _id: string
  name: ILocalizedText
  source: string
  hubExternalIdentifier?: string
  importFileName?: string
  /** Set by Admin when creating the data source; cannot be removed. */
  first: boolean
  addedAt?: string
  addedByName?: string
  people: IHolderPerson[]
}

export interface IChangedPerson {
  id: string
  name?: string
}

/** One entry under "Changes": who, when, what. */
export interface IDataSourceChange {
  at: string
  action: DataSourceChangeAction
  byName?: string
  byRole?: string
  dataHolderId?: string
  dataHolderName?: ILocalizedText
  peopleAdded?: IChangedPerson[]
  peopleRemoved?: IChangedPerson[]
}

/** The page "Data holders" of one data source (`GET /data-source-configs/{key}/data-holders`, FDPG-57). */
export interface IDataSourceHolders {
  key: string
  shortName: string
  holders: IDataSourceHolder[]
  /** Newest first. */
  changes: IDataSourceChange[]
  /** True when Keycloak could not be read: people show by id only. */
  peopleUnavailable: boolean
}

/** A data holder of the shared list the data source does not have yet. */
export interface IHolderCandidate {
  _id: string
  name: ILocalizedText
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
