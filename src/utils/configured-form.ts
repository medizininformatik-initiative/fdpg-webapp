import { CreatPrposalSteps } from '@/types/create-proposal-steps.enum'
import { FormElementType, type IFormElement, ShortTextFormat, WizardPage } from '@/types/form-definition.types'

/** The answers of one configured data source's part, by field id (`IConfiguredDataSourcePart.answers`). */
export type ConfiguredAnswers = Record<string, unknown>

/** The text box of an "Other, please specify" option (FDPG-10; the API checks the same limit). */
export const SPECIFY_MAX_LENGTH = 500

/** Answer limits when a question has none stored; the API sets these on save (FDPG-10, FDPG-23). */
export const DEFAULT_TEXT_LIMITS: Readonly<Partial<Record<FormElementType, number>>> = {
  [FormElementType.ShortText]: 500,
  [FormElementType.LongText]: 10000,
}

/** Questions with fixed options: they open follow-up questions and may have "Other, please specify". */
export const CHOICE_TYPES: readonly FormElementType[] = [
  FormElementType.SingleChoice,
  FormElementType.MultipleChoice,
  FormElementType.Dropdown,
]

/** The types with options: the choice questions and the suggestions of a list with suggestions (FDPG-10). */
export const OPTION_TYPES: readonly FormElementType[] = [...CHOICE_TYPES, FormElementType.SuggestList]

/** The types whose answer box takes a width (FDPG-10 basic styles), as the API keeps it. */
export const WIDTH_TYPES: readonly FormElementType[] = [
  FormElementType.ShortText,
  FormElementType.Date,
  FormElementType.DateRange,
  FormElementType.Dropdown,
  FormElementType.SuggestList,
]

/** The types that take an emphasis (FDPG-10 basic styles), as the API keeps it. */
export const EMPHASIS_TYPES: readonly FormElementType[] = [FormElementType.Info, FormElementType.FormattedText]

/** A list with suggestions (FDPG-10): one entry up to 500 characters, at most 50 entries; the API checks the same. */
export const SUGGESTION_MAX_LENGTH = 500
export const SUGGEST_LIST_MAX_ENTRIES = 50

/**
 * Headings, information texts, groups and formatted texts (FDPG-10, FDPG-12): researchers read them, they take no
 * answer.
 */
export const NOT_ANSWERABLE_TYPES: readonly FormElementType[] = [
  FormElementType.Heading,
  FormElementType.Info,
  FormElementType.Group,
  FormElementType.FormattedText,
]

export const isAnswerable = (element: IFormElement): boolean => !NOT_ANSWERABLE_TYPES.includes(element.type)

/** The basic fields' names, from the existing proposal texts where today's wizard has them. */
export const BASIC_FIELD_LABEL_KEYS: Readonly<Record<string, string>> = {
  typeOfUse: 'proposal.typeOfUse',
  projectTitle: 'proposal.projectTitle',
  desiredStartTime: 'proposal.desiredStartTime',
  keywords: 'proposal.keywords',
  projectFunding: 'proposal.projectFunding',
  fundingReferenceNumber: 'proposal.fundingReferenceNumber',
  personalDetails: 'proposal.personalDetails',
  institution: 'proposal.configuredForm_institution',
  participants: 'proposal.participatingScientists',
  projectDetails: 'proposal.projectDetails',
  projectAbbreviation: 'proposal.projectAbbreviation',
  projectDuration: 'proposal.projectDuration',
  projectResponsible: 'proposal.projectResponsible',
}

/** The basic fields added to the catalogue later (FDPG-7). They have no D2 name of their own. */
const FIELDS_NAMED_AS_RESEARCHERS_SEE_THEM: ReadonlySet<string> = new Set([
  'projectAbbreviation',
  'projectDuration',
  'projectResponsible',
])

/**
 * The text key of a basic field's name in the form editor, the release dialog and Admin's field list: the D2 name
 * (`admin.releases_basicField_<key>`, FDPG-60), or, for the three fields added later (FDPG-7), the label researchers
 * see, so they read the same everywhere.
 */
export const basicFieldNameKey = (key: string): string =>
  FIELDS_NAMED_AS_RESEARCHERS_SEE_THEM.has(key) ? BASIC_FIELD_LABEL_KEYS[key]! : `admin.releases_basicField_${key}`

/** The id of a question's block on its page, which page 9's link to a missing answer scrolls to (FDPG-7). */
export const questionAnchorId = (fieldId: string): string => `configured-question-${fieldId}`

/** The answer key of the "please specify" text that belongs to a choice question. */
export const specifyKey = (fieldId: string): string => `${fieldId}.specify`

export const textLimitOf = (element: IFormElement): number | undefined =>
  element.maxLength ?? DEFAULT_TEXT_LIMITS[element.type]

/** The option ids an answer chose: one for single choice and dropdown, a list for multiple choice. */
export const chosenOptionIds = (element: IFormElement, value: unknown): string[] => {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === 'string')
  }
  return typeof value === 'string' && value ? [value] : []
}

/** Whether the question's "Other, please specify" option is chosen, so its text box shows. */
export const isSpecifyChosen = (element: IFormElement, value: unknown): boolean => {
  const specifyOption = element.options?.find((option) => option.specify)
  return Boolean(specifyOption?.optionId && chosenOptionIds(element, value).includes(specifyOption.optionId))
}

/**
 * The group (FDPG-10) an element sits in: a group asked on the element's own page. Undefined when the element names
 * none, or one that is gone, retired, not a group or on another page; then it shows outside any group.
 */
export const groupOf = (element: IFormElement, elements: IFormElement[] = []): IFormElement | undefined => {
  if (!element.groupId || element.type === FormElementType.Group) {
    return undefined
  }
  return elements.find(
    (candidate) =>
      candidate.fieldId === element.groupId &&
      candidate.type === FormElementType.Group &&
      !candidate.retired &&
      candidate.page === element.page,
  )
}

/**
 * The elements of one page that researchers see, in their order: questions, headings, information texts, groups and
 * formatted texts. Retired elements are left out. The questions of a group (FDPG-10) follow right after it, in their
 * own order, so the wizard, the preview and the summary show them in the group's box.
 */
export const questionsOfPage = (elements: IFormElement[] = [], page: number): IFormElement[] => {
  const onPage = elements
    .filter((element) => element.page === page && !element.retired)
    .sort((a, b) => a.order - b.order)
  const inGroup = (element: IFormElement) => groupOf(element, onPage) !== undefined
  return onPage
    .filter((element) => !inGroup(element))
    .flatMap((element) =>
      element.type === FormElementType.Group
        ? [element, ...onPage.filter((member) => inGroup(member) && member.groupId === element.fieldId)]
        : [element],
    )
}

/** The wizard page each step shows (FDPG-7). Steps without a configured part (1, 2 and 9) are not listed. */
export const WIZARD_PAGE_OF_STEP: Readonly<Partial<Record<CreatPrposalSteps, WizardPage>>> = {
  [CreatPrposalSteps.Variables]: WizardPage.Variables,
  [CreatPrposalSteps.Casesohort]: WizardPage.Cohort,
  [CreatPrposalSteps.DataUsage]: WizardPage.DataUsage,
  [CreatPrposalSteps.ProjectDetails]: WizardPage.ProjectDetails,
  [CreatPrposalSteps.ProjectParticipants]: WizardPage.Participants,
  [CreatPrposalSteps.ResearchProject]: WizardPage.ResearchProject,
}

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Empty: nothing, blank text, an empty list, or a date range with neither date. */
export const isEmptyAnswer = (value: unknown): boolean =>
  value === undefined ||
  value === null ||
  (typeof value === 'string' && value.trim() === '') ||
  (Array.isArray(value) && value.length === 0) ||
  (isPlainObject(value) && Object.values(value).every(isEmptyAnswer))

/** A date range answer (FDPG-10): its two dates, empty where not set. */
export const dateRangeOf = (value: unknown): { from: string; to: string } => {
  const range = isPlainObject(value) ? value : {}
  return {
    from: typeof range.from === 'string' ? range.from : '',
    to: typeof range.to === 'string' ? range.to : '',
  }
}

/** The format checks of a short text (FDPG-10), the same as the API's `fitsFormat`. */
const FORMAT_PATTERNS: Readonly<Record<ShortTextFormat, RegExp>> = {
  [ShortTextFormat.Email]: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  [ShortTextFormat.Number]: /^[+-]?\d+([.,]\d+)?$/,
  [ShortTextFormat.Url]: /^https?:\/\/[^\s/?#.]+(\.[^\s/?#.]+)+([/?#]\S*)?$/i,
}

/** Whether a short text has its format; a text without a format always fits. */
export const fitsFormat = (format: ShortTextFormat | undefined, value: string): boolean =>
  !format || !FORMAT_PATTERNS[format] || FORMAT_PATTERNS[format].test(value.trim())

/**
 * What still keeps a visible question from being handed in, as the text-key suffix of `proposal.answerProblem_<code>`
 * (FDPG-7, FDPG-10), or undefined when nothing does: no answer to a required question, a date range with one date,
 * a date range that ends before it starts, or a short text without its format. The server refuses the hand-in for
 * the same (NF-A18). "Other, please specify" without its text is `isSpecifyTextMissing`.
 */
export const answerProblemOf = (element: IFormElement, answers: ConfiguredAnswers = {}): string | undefined => {
  const value = answers[element.fieldId!]
  if (isEmptyAnswer(value)) {
    return element.required ? 'ANSWER_REQUIRED' : undefined
  }
  if (element.type === FormElementType.DateRange) {
    const { from, to } = dateRangeOf(value)
    if (!from || !to) {
      return 'ANSWER_REQUIRED'
    }
    return to < from ? 'ANSWER_RANGE_ORDER' : undefined
  }
  if (element.type === FormElementType.ShortText && typeof value === 'string' && !fitsFormat(element.format, value)) {
    return 'ANSWER_INVALID_FORMAT'
  }
  return undefined
}

/** Whether "Other, please specify" is chosen but its text is still empty; also in an optional question (FDPG-10). */
export const isSpecifyTextMissing = (element: IFormElement, answers: ConfiguredAnswers = {}): boolean =>
  isSpecifyChosen(element, answers[element.fieldId!]) && isEmptyAnswer(answers[specifyKey(element.fieldId!)])

/**
 * The questions of one page that still need an answer (FDPG-7 "fields missing"): required ones without an
 * answer, those whose "please specify" text is empty, and those whose answer does not fit yet (`answerProblemOf`,
 * FDPG-10). The server refuses the hand-in for the same questions (NF-A18).
 */
export const missingAnswersOfPage = (
  elements: IFormElement[] = [],
  page: number,
  answers: ConfiguredAnswers = {},
): IFormElement[] =>
  visibleQuestionsOfPage(elements, page, answers).filter(
    (element) =>
      isAnswerable(element) &&
      (answerProblemOf(element, answers) !== undefined || isSpecifyTextMissing(element, answers)),
  )

/**
 * Whether a follow-up question (FDPG-11) shows: while its trigger's answer holds one of its options. The
 * server applies the same rule for "Required" and drops hidden answers at hand-in (NF-A18).
 */
export const isElementVisible = (
  element: IFormElement,
  elements: IFormElement[] = [],
  answers: ConfiguredAnswers = {},
): boolean => {
  if (!element.condition) {
    return true
  }
  const trigger = elements.find((candidate) => candidate.fieldId === element.condition!.fieldId)
  if (!trigger) {
    return false
  }
  const chosen = chosenOptionIds(trigger, answers[trigger.fieldId!])
  return element.condition.optionIds.some((optionId) => chosen.includes(optionId))
}

/** The elements of one page that show with these answers: hidden follow-up questions are left out. */
export const visibleQuestionsOfPage = (
  elements: IFormElement[] = [],
  page: number,
  answers: ConfiguredAnswers = {},
): IFormElement[] => questionsOfPage(elements, page).filter((element) => isElementVisible(element, elements, answers))
