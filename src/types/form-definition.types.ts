import type { ILocalizedText } from './data-source-config.types'

export enum FormDefinitionState {
  Draft = 'DRAFT',
  Pending = 'PENDING',
  Released = 'RELEASED',
  SentBack = 'SENT_BACK',
}

/** The core element types of delivery A (FDPG-10). */
export enum FormElementType {
  ShortText = 'SHORT_TEXT',
  LongText = 'LONG_TEXT',
  SingleChoice = 'SINGLE_CHOICE',
  MultipleChoice = 'MULTIPLE_CHOICE',
  Dropdown = 'DROPDOWN',
  Date = 'DATE',
}

/** Pages of the configured wizard. Own questions go on pages 3 to 8. */
export enum WizardPage {
  DataSources = 1,
  Guide = 2,
  Variables = 3,
  Cohort = 4,
  DataUsage = 5,
  ProjectDetails = 6,
  Participants = 7,
  ResearchProject = 8,
  FinalCheck = 9,
}

export enum BasicFieldSwitch {
  AlwaysOn = 'ALWAYS_ON',
  OnOff = 'ON_OFF',
  WithParent = 'WITH_PARENT',
}

export enum BasicFieldRequired {
  Always = 'ALWAYS',
  Never = 'NEVER',
  DataSourceChooses = 'DATA_SOURCE_CHOOSES',
}

export interface IBasicField {
  key: string
  d2: string
  page: WizardPage
  switch: BasicFieldSwitch
  required: BasicFieldRequired
  parent?: string
}

export interface IBasicFieldSetting {
  key: string
  enabled: boolean
  required: boolean
}

export interface IFormElementOption {
  /** Empty for a new option; the API generates it. */
  optionId?: string
  label: ILocalizedText
}

export interface IFormElement {
  /** Field identity. Empty for a new element; the API generates it and it never changes. */
  fieldId?: string
  page: number
  order: number
  type: FormElementType
  label: ILocalizedText
  help?: ILocalizedText
  example?: ILocalizedText
  required?: boolean
  options?: IFormElementOption[]
  retired?: boolean
}

/** Page-3 settings that travel with the form version. */
export interface IVariablesSettings {
  methodCDescription?: ILocalizedText
  freeTextLabel?: ILocalizedText
  freeTextRequired?: boolean
}

export interface IFormDraftSave {
  basicFields: IBasicFieldSetting[]
  elements: IFormElement[]
  variables?: IVariablesSettings
}

export interface IFormDefinition extends IFormDraftSave {
  _id: string
  dataSourceKey: string
  state: FormDefinitionState
  version?: number
  basedOnVersion?: number
  variables: IVariablesSettings
  changeNote?: ILocalizedText
  updatedAt?: string
}

export interface IFormProblem {
  /** Text key: `formEditor.problem.<code>`. */
  code: string
  fieldId?: string
  page?: number
  params?: Record<string, string | number>
}

/** Answer of "Check for problems": errors block a release request, warnings do not. */
export interface IFormValidationResult {
  errors: IFormProblem[]
  warnings: IFormProblem[]
}
