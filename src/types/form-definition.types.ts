import type { ILocalizedText } from './data-source-config.types'
import type { IFinalCheckStatement, IGuideBlock } from './guide.types'

export enum FormDefinitionState {
  Draft = 'DRAFT',
  Pending = 'PENDING',
  Released = 'RELEASED',
  SentBack = 'SENT_BACK',
}

/** The element types a DataSourceAdmin combines freely (FDPG-9, FDPG-10). */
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
  /** A group of questions (fieldset, FDPG-10): a titled box; questions join it with `groupId`. Not answerable. */
  Group = 'GROUP',
  /** A list with suggestions (datalist, FDPG-10): own entries or the `options` as suggestions; a list of texts. */
  SuggestList = 'SUGGEST_LIST',
  /** A date range (FDPG-10): `{ from, to }`, each `YYYY-MM-DD`. */
  DateRange = 'DATE_RANGE',
  /** A formatted text between questions (FDPG-10): `text` is formatted text the API cleaned. Not answerable. */
  FormattedText = 'FORMATTED_TEXT',
}

/** The format a short text checks (FDPG-10). Unset: any text. */
export enum ShortTextFormat {
  Email = 'EMAIL',
  Number = 'NUMBER',
  Url = 'URL',
}

/** The width of an answer box (FDPG-10 basic styles), a fixed choice mapped to the app's own classes. */
export enum ElementWidth {
  Full = 'FULL',
  Medium = 'MEDIUM',
  Short = 'SHORT',
}

/** How an information or formatted text stands out (FDPG-10 basic styles). Unset: a note box. */
export enum TextEmphasis {
  Note = 'NOTE',
  Important = 'IMPORTANT',
  Plain = 'PLAIN',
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
  /** Where researchers fill the field in, when that is not `page` ("Project abbreviation": page 1). */
  researcherPage?: WizardPage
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
  /** Information texts (FDPG-12): plain text with line breaks, never HTML. Formatted texts (FDPG-10): cleaned HTML. */
  text?: ILocalizedText
  /** Text questions: shown in full in a permanent box, up to 5,000 characters (FDPG-23). */
  example?: ILocalizedText
  /** Text questions: the answer limit in characters. The API sets the default on save (FDPG-10). */
  maxLength?: number
  required?: boolean
  options?: IFormElementOption[]
  /** Follow-up question (FDPG-11): shown only while the trigger's answer holds one of the options. */
  condition?: IFormElementCondition
  /** The field id of the group (FDPG-10) the element sits in, on the same page. */
  groupId?: string
  /** Short text: the format checked at hand-in (FDPG-10). */
  format?: ShortTextFormat
  /** The width of the answer box (FDPG-10 basic styles). Unset: full width. */
  width?: ElementWidth
  /** Information and formatted texts: how they stand out (FDPG-10 basic styles). Unset: a note box. */
  emphasis?: TextEmphasis
  retired?: boolean
}

/** Page-3 settings that travel with the form version. */
export interface IVariablesSettings {
  methodCDescription?: ILocalizedText
  freeTextLabel?: ILocalizedText
  /** Method A and B: the optional info text behind the free-text field's "?" (FDPG-61). */
  freeTextInfo?: ILocalizedText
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
  /** The data source's notes on the guide page (page 2), FDPG-6. Absent from answers of an older API. */
  notes?: IGuideBlock[]
  /** The data source's statements on the final check (page 9), FDPG-6. */
  statements?: (IFinalCheckStatement & { statementId: string })[]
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
