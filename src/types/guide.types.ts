import type { ILocalizedText } from './data-source-config.types'

/** Kinds of block on the guide page (FDPG-6). */
export enum GuideBlockType {
  /** Plain text, shown as a heading. */
  Heading = 'HEADING',
  /** Formatted text. */
  Text = 'TEXT',
  /** A bulleted list of plain-text items. */
  List = 'LIST',
  /** Formatted text, shown as an important note. */
  Note = 'NOTE',
  /** An uploaded picture (PNG, JPEG or SVG) with its alternative text in German and English. */
  Image = 'IMAGE',
}

export enum GuideState {
  Draft = 'DRAFT',
  Released = 'RELEASED',
}

export interface IGuideBlock {
  type: GuideBlockType
  /** Heading: plain text. Text and note: formatted text (HTML cleaned by the API). */
  text?: ILocalizedText
  /** List only. */
  items?: ILocalizedText[]
  /** Image only: the uploaded picture. */
  imageId?: string
  /** Image only: the alternative text, plain text; both languages are required for the release. */
  alt?: ILocalizedText
}

export interface IFinalCheckStatement {
  /** Empty for a statement not saved yet; the API generates it. */
  statementId?: string
  /** Formatted text (HTML cleaned by the API). */
  text: ILocalizedText
}

/** A released version or the draft of the guide page and the final-check statements. */
export interface IGuideVersion {
  state: GuideState
  version?: number
  basedOnVersion?: number
  blocks: IGuideBlock[]
  statements: (IFinalCheckStatement & { statementId: string })[]
  updatedAt?: string
  releasedAt?: string
}

export enum GuideProblemCode {
  NothingToRelease = 'NOTHING_TO_RELEASE',
  EmptyBlock = 'EMPTY_BLOCK',
  EmptyStatement = 'EMPTY_STATEMENT',
  MissingLanguage = 'MISSING_LANGUAGE',
  /** A picture lacks its alternative text in one language (blocks the release). */
  MissingAltText = 'MISSING_ALT_TEXT',
}

export interface IGuideProblem {
  level: 'ERROR' | 'WARNING'
  code: GuideProblemCode
  /** Counted from 1. */
  block?: number
  item?: number
  statement?: number
  language?: 'de' | 'en'
}

export interface IGuideDraft extends IGuideVersion {
  /** Errors first; errors block the release. */
  problems: IGuideProblem[]
}

/** What the form editor saves for a data source's notes (page 2) and statements (page 9), FDPG-6. */
export interface IFormGuideTextsSave {
  notes: IGuideBlock[]
  statements: IFinalCheckStatement[]
}

/** One chosen data source's notes on page 2 and statements on page 9, from the form version the application holds. */
export interface IDataSourceGuideTexts {
  key: string
  /** The data source's name, as on page 1. */
  label: string
  formVersion: number
  notes: IGuideBlock[]
  statements: (IFinalCheckStatement & { statementId: string })[]
}

export interface IGuideDraftSave {
  blocks: IGuideBlock[]
  statements: IFinalCheckStatement[]
}

/** What the hand-in on page 9 sends with `PUT /proposals/:id`, next to the content (FDPG-6). */
export interface IFinalCheckHandIn {
  /** The version of the statements shown; empty while none is released. */
  guideVersion?: number
  confirmedStatementIds: string[]
}

/** Error codes of a refused hand-in. */
export enum FinalCheckErrorCode {
  StatementsChanged = 'FINAL_CHECK_STATEMENTS_CHANGED',
  StatementsNotConfirmed = 'FINAL_CHECK_STATEMENTS_NOT_CONFIRMED',
  /** Creating an application that is handed in at once, or the status route: hand it in on page 9. */
  HandInOnPageNine = 'FINAL_CHECK_HAND_IN_ON_PAGE_9',
}

/** A required answer page 9 lists as missing. */
export interface IFinalCheckMissingAnswer {
  /** The wizard step (`CreatPrposalSteps`) that asks for it. */
  step: number
  /** The form item's path, to find it on its page. */
  prop: string
  /** The question as the page shows it. */
  label: string
  /** The element's id on its page, when the answer is no form item: a wave's list on page 3 (FDPG-32). */
  anchorId?: string
}

/** One line of the status table on page 9: the shared questions, or one data source's own part. */
export interface IFinalCheckPart {
  key: string
  label: string
  missing: IFinalCheckMissingAnswer[]
}

/** Why "Submit application" on page 9 is not possible yet. Empty when it is. */
export interface IFinalCheckBlockers {
  missingAnswers: number
  openStatements: number
  openTasks: boolean
  /** The application has not been saved yet. */
  notSaved: boolean
}
