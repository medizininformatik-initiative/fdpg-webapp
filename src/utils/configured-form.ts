import { CreatPrposalSteps } from '@/types/create-proposal-steps.enum'
import { FormElementType, type IFormElement, WizardPage } from '@/types/form-definition.types'

/** The answers of one configured data source's part, by field id (`IConfiguredDataSourcePart.answers`). */
export type ConfiguredAnswers = Record<string, unknown>

/** The text box of an "Other, please specify" option (FDPG-10; the API checks the same limit). */
export const SPECIFY_MAX_LENGTH = 500

/** Answer limits when a question has none stored; the API sets these on save (FDPG-10, FDPG-23). */
export const DEFAULT_TEXT_LIMITS: Readonly<Partial<Record<FormElementType, number>>> = {
  [FormElementType.ShortText]: 500,
  [FormElementType.LongText]: 10000,
}

export const CHOICE_TYPES: readonly FormElementType[] = [
  FormElementType.SingleChoice,
  FormElementType.MultipleChoice,
  FormElementType.Dropdown,
]

/** Headings and information texts (FDPG-12): researchers read them, they take no answer. */
export const NOT_ANSWERABLE_TYPES: readonly FormElementType[] = [FormElementType.Heading, FormElementType.Info]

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
 * The elements of one page that researchers see, in their order: questions, headings and information texts.
 * Retired elements are left out.
 */
export const questionsOfPage = (elements: IFormElement[] = [], page: number): IFormElement[] =>
  elements.filter((element) => element.page === page && !element.retired).sort((a, b) => a.order - b.order)

/** The wizard page each step shows (FDPG-7). Steps without a configured part (1, 2 and 9) are not listed. */
export const WIZARD_PAGE_OF_STEP: Readonly<Partial<Record<CreatPrposalSteps, WizardPage>>> = {
  [CreatPrposalSteps.Variables]: WizardPage.Variables,
  [CreatPrposalSteps.Casesohort]: WizardPage.Cohort,
  [CreatPrposalSteps.DataUsage]: WizardPage.DataUsage,
  [CreatPrposalSteps.ProjectDetails]: WizardPage.ProjectDetails,
  [CreatPrposalSteps.ProjectParticipants]: WizardPage.Participants,
  [CreatPrposalSteps.ResearchProject]: WizardPage.ResearchProject,
}

const isEmptyAnswer = (value: unknown): boolean =>
  value === undefined ||
  value === null ||
  (typeof value === 'string' && value.trim() === '') ||
  (Array.isArray(value) && value.length === 0)

/** Whether "Other, please specify" is chosen but its text is still empty; also in an optional question (FDPG-10). */
export const isSpecifyTextMissing = (element: IFormElement, answers: ConfiguredAnswers = {}): boolean =>
  isSpecifyChosen(element, answers[element.fieldId!]) && isEmptyAnswer(answers[specifyKey(element.fieldId!)])

/**
 * The questions of one page that still need an answer (FDPG-7 "fields missing"): required ones without an
 * answer, and those whose "please specify" text is empty. The server refuses the hand-in for the same
 * questions (NF-A18).
 */
export const missingAnswersOfPage = (
  elements: IFormElement[] = [],
  page: number,
  answers: ConfiguredAnswers = {},
): IFormElement[] =>
  visibleQuestionsOfPage(elements, page, answers).filter(
    (element) =>
      isAnswerable(element) &&
      ((element.required && isEmptyAnswer(answers[element.fieldId!])) || isSpecifyTextMissing(element, answers)),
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
): IFormElement[] =>
  questionsOfPage(elements, page).filter((element) => isElementVisible(element, elements, answers))
