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
  /** A heading between questions (FDPG-12); its text is `label`. Not answerable. */
  Heading = 'HEADING',
  /** An information text between questions (FDPG-12): `text`, plain with line breaks; `label` an optional title. */
  Info = 'INFO',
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

/** Follow-up rule (FDPG-11), one level deep. */
export interface IFormElementCondition {
  /** The trigger: a single choice, multiple choice or dropdown question. */
  fieldId: string
  optionIds: string[]
}

export interface IFormElementOption {
  /** Empty for a new option; the API generates it. */
  optionId?: string
  label: ILocalizedText
  /** "Other, please specify": choosing it opens a short text of up to 500 characters (FDPG-10). */
  specify?: boolean
  /**
   * Info text behind the "?" next to an option of "Type of use" (FDPG-7). Missing in drafts and versions stored
   * before it existed; then the option shows no "?".
   */
  help?: ILocalizedText
}

export interface IFormElement {
  /** Field identity. Empty for a new element; the API generates it and it never changes. */
  fieldId?: string
  /**
   * `typeOfUse` on the "Type of use" question (FDPG-7). The API adds it to every form and fixes its page, type,
   * label and "Required"; the data source sets its options and help text.
   */
  basicField?: 'typeOfUse'
  page: number
  order: number
  type: FormElementType
  label: ILocalizedText
  /** Answerable questions: the text behind the "?" (FDPG-24). No text in either language: no "?". */
  help?: ILocalizedText
  /** Information texts only (FDPG-12): plain text with line breaks, never HTML. */
  text?: ILocalizedText
  /** Text questions: shown in full in a permanent box, up to 5,000 characters (FDPG-23). */
  example?: ILocalizedText
  /** Text questions: the answer limit in characters. The API sets the default on save (FDPG-10). */
  maxLength?: number
  required?: boolean
  options?: IFormElementOption[]
  /** Follow-up question (FDPG-11): shown only while the trigger's answer holds one of the options. */
  condition?: IFormElementCondition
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
  /** Text key: `admin.formProblem_<code>`. */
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
