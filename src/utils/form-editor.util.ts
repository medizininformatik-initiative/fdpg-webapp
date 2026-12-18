import type { ILocalizedText } from '@/types/data-source-config.types'
import {
  BasicFieldRequired,
  BasicFieldSwitch,
  FormElementType,
  type IBasicField,
  type IBasicFieldSetting,
  type IFormDraftSave,
  type IFormElement,
  type IFormElementOption,
} from '@/types/form-definition.types'
import { CHOICE_TYPES, isAnswerable, OPTION_TYPES } from '@/utils/configured-form'
import { cloneDeep } from 'lodash-es'

/**
 * The form editor's rules that do not need the screen (FDPG-13). The API applies the same rules on save and in
 * "Check for problems"; the editor applies them so the screen shows at once what the API will store.
 */

/** The pages that take the data source's own questions (FDPG-9). */
export const EDITOR_PAGES = [3, 4, 5, 6, 7, 8] as const

/** The wizard's own step titles for pages 3 to 8, as the preview (FDPG-17) uses them. */
export const EDITOR_PAGE_TITLE_KEYS: Readonly<Record<number, string>> = {
  // FDPG-6: the data source's notes (page 2) and statements (page 9); no questions go there.
  2: 'sidebar.Guide',
  3: 'sidebar.Variables',
  4: 'sidebar.Casesohort',
  5: 'sidebar.DataUsage',
  6: 'sidebar.ProjectDetails',
  7: 'sidebar.ProjectParticipants',
  8: 'sidebar.ResearchProject',
  9: 'sidebar.FinalCheck',
}

/**
 * The basic field the API asks as one of the data source's questions: "Type of use" (FDPG-7). The API adds it to
 * every form, first on page 5, and fixes its page, type, label and "Required"; the data source sets its options and
 * help text.
 */
export const TYPE_OF_USE_KEY = 'typeOfUse'

/** Whether the element is the "Type of use" question, whose fixed parts the editor does not offer to change. */
export const isTypeOfUse = (element: Pick<IFormElement, 'basicField'>): boolean =>
  element.basicField === TYPE_OF_USE_KEY

/** The keys of the basic fields the form asks as questions, which are not listed among the basic fields again. */
export const basicFieldsAsQuestions = (elements: IFormElement[]): Set<string> =>
  new Set(elements.flatMap((element) => (element.basicField ? [element.basicField] : [])))

/** Above this many fields to fill in, a page gets a warning, never a limit (FDPG-9, `FIELDS_PER_PAGE_WARNING`). */
export const FIELDS_PER_PAGE_WARNING = 15

/** What "Add to this page" offers, in the prototype's order (FDPG-10, FDPG-12). */
export const EDITOR_ELEMENT_TYPES: readonly FormElementType[] = [
  FormElementType.ShortText,
  FormElementType.LongText,
  FormElementType.SingleChoice,
  FormElementType.MultipleChoice,
  FormElementType.Dropdown,
  FormElementType.SuggestList,
  FormElementType.Group,
  FormElementType.Heading,
  FormElementType.Info,
  FormElementType.FormattedText,
  FormElementType.Date,
  FormElementType.DateRange,
]

/** The longest formatted text per language (FDPG-10), the guide's limit; the API's text limit is the same. */
export const FORMATTED_TEXT_MAX_LENGTH = 10000

export const TEXT_TYPES: readonly FormElementType[] = [FormElementType.ShortText, FormElementType.LongText]

/** The longest example text per language (FDPG-23). */
export const EXAMPLE_MAX_LENGTH = 5000

/** A new element of the given type, at the end of the page. The API gives it its field id on save. */
export const newElement = (type: FormElementType, page: number): IFormElement => ({
  page,
  order: 0,
  type,
  label: {},
  required: false,
  retired: false,
  ...(OPTION_TYPES.includes(type) ? { options: [{ label: {} }, { label: {} }] } : {}),
  ...(type === FormElementType.Info || type === FormElementType.FormattedText ? { text: {} } : {}),
})

const fixedRequired = (field: IBasicField): boolean | undefined => {
  if (field.required === BasicFieldRequired.Always) {
    return true
  }
  return field.required === BasicFieldRequired.Never ? false : undefined
}

/**
 * One row per catalogue field, in catalogue order, with the catalogue's rules applied, as the API's
 * `normalizeBasicFields` stores them: always-on fields on, fixed "Required" fixed, a field that is off never
 * required, and a field that depends on another off while that one is off. A missing row is on.
 */
export const normalizeBasicRows = (catalogue: IBasicField[], rows: IBasicFieldSetting[] = []): IBasicFieldSetting[] => {
  const sent = new Map(rows.map((row) => [row.key, row]))
  const firstPass = catalogue.map((field) => {
    const row = sent.get(field.key) ?? { key: field.key, enabled: true, required: fixedRequired(field) ?? false }
    const enabled = field.switch === BasicFieldSwitch.AlwaysOn ? true : row.enabled
    return { key: field.key, enabled, required: enabled && (fixedRequired(field) ?? row.required) }
  })
  const enabledByKey = new Map(firstPass.map((row) => [row.key, row.enabled]))
  return firstPass.map((row, index) => {
    const field = catalogue[index]
    return field.switch === BasicFieldSwitch.WithParent && !enabledByKey.get(field.parent ?? '')
      ? { ...row, enabled: false, required: false }
      : row
  })
}

/**
 * The elements in the order the API stores them: by page, then as they stand in the editor's list, numbered
 * 0, 1, 2 … on each page. The API answers in the same order, so the n-th saved element is the n-th sent one.
 */
export const orderedForSave = (elements: IFormElement[]): IFormElement[] =>
  elements
    .map((element, index) => ({ element, index }))
    .sort((a, b) => a.element.page - b.element.page || a.index - b.index)
    .map(({ element }) => element)

/**
 * The body of `PUT /form-definitions/:key/draft`, with each element's place as its `order`.
 *
 * The page-3 settings (`variables`) are left out unless given. Only `/ds/variables` writes them (S3): an editor
 * autosave that carried them would write back what an older tab loaded. "Start a draft" gives them, as the copy
 * of the live version.
 */
export const draftBody = (
  basicFields: IBasicFieldSetting[],
  elements: IFormElement[],
  variables?: IFormDraftSave['variables'],
): IFormDraftSave => {
  const nextOrder = new Map<number, number>()
  return {
    basicFields: basicFields.map(({ key, enabled, required }) => ({ key, enabled, required })),
    elements: orderedForSave(elements).map((element) => {
      const order = nextOrder.get(element.page) ?? 0
      nextOrder.set(element.page, order + 1)
      return {
        ...(element.fieldId ? { fieldId: element.fieldId } : {}),
        ...(element.basicField ? { basicField: element.basicField } : {}),
        page: element.page,
        order,
        type: element.type,
        label: copyText(element.label),
        ...(hasText(element.help) ? { help: copyText(element.help) } : {}),
        ...(element.text ? { text: copyText(element.text) } : {}),
        ...(hasText(element.example) ? { example: copyText(element.example) } : {}),
        ...(element.maxLength != null ? { maxLength: element.maxLength } : {}),
        required: isAnswerable(element) ? !!element.required : false,
        ...(element.options
          ? {
              options: element.options.map((option) => ({
                ...(option.optionId ? { optionId: option.optionId } : {}),
                label: copyText(option.label),
                ...(option.specify ? { specify: true } : {}),
                // Only the options of "Type of use" carry an info text (FDPG-7); the API drops it elsewhere.
                ...(isTypeOfUse(element) && hasText(option.help) ? { help: copyText(option.help) } : {}),
              })),
            }
          : {}),
        ...(element.condition
          ? { condition: { fieldId: element.condition.fieldId, optionIds: [...element.condition.optionIds] } }
          : {}),
        ...(element.groupId ? { groupId: element.groupId } : {}),
        ...(element.format ? { format: element.format } : {}),
        ...(element.width ? { width: element.width } : {}),
        ...(element.emphasis ? { emphasis: element.emphasis } : {}),
        retired: !!element.retired,
      }
    }),
    ...(variables ? { variables } : {}),
  }
}

const copyText = (text: ILocalizedText | undefined): ILocalizedText => ({ de: text?.de ?? '', en: text?.en ?? '' })

/**
 * Whether an optional text (help, example) holds anything. A text blank in both languages is left out of the
 * draft, so an empty help text and no help text are the same question.
 */
const hasText = (text: ILocalizedText | undefined): text is ILocalizedText => !!(text?.de?.trim() || text?.en?.trim())

/** An element as it was sent in a save, with its options as they stood then. */
export interface ISentElement {
  element: IFormElement
  options?: IFormElementOption[]
}

/**
 * The elements in the order they are sent (`orderedForSave`), each with a copy of its option list. The
 * DataSourceAdmin may add, move or remove elements and options while the save runs; the copies keep the ids
 * of the answer on the objects that were sent.
 */
export const snapshotForSave = (elements: IFormElement[]): ISentElement[] =>
  orderedForSave(elements).map((element) => ({
    element,
    ...(element.options ? { options: [...element.options] } : {}),
  }))

/**
 * Adds the "Type of use" question the API answered with when the editor's list has none: a draft saved before the
 * API added the question gets it on its next save. It goes first, as the API keeps it first on page 5.
 *
 * @returns whether the question was added
 */
export const adoptTypeOfUse = (elements: IFormElement[], saved: IFormElement[]): boolean => {
  const question = saved.find(isTypeOfUse)
  if (!question || elements.some((element) => isTypeOfUse(element) || element.fieldId === question.fieldId)) {
    return false
  }
  elements.unshift(cloneDeep(question))
  return true
}

/**
 * Gives the elements and options that were new in a save the ids the API answered with. `sent` is the snapshot
 * taken when the save started (`snapshotForSave`); `saved` the API's answer. Objects removed while the save ran
 * keep their id unseen, which is harmless.
 */
export const takeOverIds = (sent: ISentElement[], saved: IFormElement[]): void => {
  sent.forEach(({ element, options }, index) => {
    const answer = saved[index]
    if (!answer) {
      return
    }
    if (!element.fieldId) {
      element.fieldId = answer.fieldId
    }
    options?.forEach((option, optionIndex) => {
      if (!option.optionId) {
        option.optionId = answer.options?.[optionIndex]?.optionId
      }
    })
  })
}

/** Fields to fill in on each page: the basic fields switched on and the own questions not retired. */
export const fieldsPerPage = (
  catalogue: IBasicField[],
  basicFields: IBasicFieldSetting[],
  elements: IFormElement[],
): Map<number, number> => {
  const counts = new Map<number, number>(EDITOR_PAGES.map((page) => [page, 0]))
  const enabled = new Set(basicFields.filter((row) => row.enabled).map((row) => row.key))
  const asQuestions = basicFieldsAsQuestions(elements)
  catalogue
    .filter((field) => enabled.has(field.key) && !asQuestions.has(field.key))
    .forEach((field) => counts.set(field.page, (counts.get(field.page) ?? 0) + 1))
  elements
    .filter((element) => !element.retired && isAnswerable(element))
    .forEach((element) => counts.set(element.page, (counts.get(element.page) ?? 0) + 1))
  return counts
}

/**
 * Whether a follow-up rule can be set on this element (FDPG-11): questions, information texts and formatted texts.
 * "Type of use" is always asked, so it is never a follow-up; it can open follow-ups like any choice question. A group
 * is never a follow-up (FDPG-10): its questions may be, one by one.
 */
export const canBeFollowUp = (element: IFormElement): boolean =>
  element.type !== FormElementType.Heading && element.type !== FormElementType.Group && !isTypeOfUse(element)

/**
 * The groups (FDPG-10) an element may join: saved groups on its page that are still asked. A group joins no group,
 * and "Type of use" stays where the API keeps it.
 */
export const groupCandidates = (elements: IFormElement[], element: IFormElement): IFormElement[] =>
  element.type === FormElementType.Group || isTypeOfUse(element)
    ? []
    : elements.filter(
        (candidate) =>
          candidate.type === FormElementType.Group &&
          !!candidate.fieldId &&
          !candidate.retired &&
          candidate.page === element.page,
      )

/** The elements of the draft that sit in this group (FDPG-10). */
export const membersOf = (elements: IFormElement[], group: IFormElement): IFormElement[] =>
  group.fieldId ? elements.filter((candidate) => candidate.groupId === group.fieldId) : []

/**
 * Puts the element into a group (FDPG-10), or takes it out with `undefined`. A joining element moves right after the
 * group's last question, so the editor's order is the order researchers see in the box.
 */
export const joinGroup = (elements: IFormElement[], element: IFormElement, groupId: string | undefined): void => {
  if (!groupId) {
    delete element.groupId
    return
  }
  const group = elements.find((candidate) => candidate.fieldId === groupId)
  if (!group) {
    return
  }
  element.groupId = groupId
  const index = elements.indexOf(element)
  if (index < 0) {
    return
  }
  elements.splice(index, 1)
  const others = membersOf(elements, group).filter((member) => member.page === group.page)
  const after = others.length ? elements.indexOf(others[others.length - 1]) : elements.indexOf(group)
  elements.splice(after + 1, 0, element)
}

/** Takes every question out of a group that leaves the draft or is retired (FDPG-10), so none points at it. */
export const releaseMembers = (elements: IFormElement[], group: IFormElement): void => {
  membersOf(elements, group).forEach((member) => delete member.groupId)
}

/**
 * The questions that may open `element` as a follow-up (FDPG-11): saved choice questions with options, not retired,
 * without a rule of their own, that come before it (an earlier page, or earlier on the same page).
 */
export const triggerCandidates = (elements: IFormElement[], element: IFormElement): IFormElement[] => {
  const ordered = orderedForSave(elements.filter((candidate) => !candidate.retired))
  const position = ordered.indexOf(element)
  return ordered.filter(
    (candidate, index) =>
      candidate !== element &&
      !!candidate.fieldId &&
      !candidate.condition &&
      CHOICE_TYPES.includes(candidate.type) &&
      (candidate.options ?? []).some((option) => !!option.optionId) &&
      (position < 0 || index < position),
  )
}

/** Whether any element not retired is a follow-up of this one. A trigger cannot be a follow-up itself. */
export const hasFollowUps = (elements: IFormElement[], element: IFormElement): boolean =>
  !!element.fieldId &&
  elements.some((candidate) => !candidate.retired && candidate.condition?.fieldId === element.fieldId)

/** A follow-up whose trigger is gone or retired: "Check for problems" reports it as an error. */
export const hasBrokenCondition = (elements: IFormElement[], element: IFormElement): boolean => {
  if (!element.condition) {
    return false
  }
  const trigger = elements.find((candidate) => candidate.fieldId === element.condition?.fieldId)
  return !trigger || !!trigger.retired
}

/**
 * Moves the element one place up or down among the elements of its page; the list keeps everything else.
 * "Type of use" stays first on its page: it does not move, and nothing moves above it.
 */
export const moveWithinPage = (elements: IFormElement[], element: IFormElement, direction: -1 | 1): void => {
  const index = elements.indexOf(element)
  if (index < 0 || isTypeOfUse(element)) {
    return
  }
  let target = index + direction
  while (target >= 0 && target < elements.length && elements[target].page !== element.page) {
    target += direction
  }
  if (target < 0 || target >= elements.length || isTypeOfUse(elements[target])) {
    return
  }
  elements[index] = elements[target]
  elements[target] = element
}

/**
 * Moves the element to the end of another page. "Type of use" keeps its page. A question leaves its group, which stays
 * on its page; a group takes its questions along, in their order (FDPG-10).
 */
export const moveToPage = (elements: IFormElement[], element: IFormElement, page: number): void => {
  const index = elements.indexOf(element)
  if (index < 0 || element.page === page || isTypeOfUse(element)) {
    return
  }
  const moving =
    element.type === FormElementType.Group
      ? [element, ...membersOf(elements, element).filter((member) => member.page === element.page)]
      : [element]
  moving.forEach((item) => {
    elements.splice(elements.indexOf(item), 1)
    item.page = page
    elements.push(item)
  })
  if (element.type !== FormElementType.Group) {
    delete element.groupId
  }
}

/** What "Request release" lists: the draft against the live version, or against an empty form (FDPG-13). */
export interface IDraftChanges {
  added: IFormElement[]
  changed: IFormElement[]
  /** Questions of the live version that the draft retires ("No longer asked"). */
  retired: IFormElement[]
  /** Questions retired in the live version that the draft asks again. */
  askedAgain: IFormElement[]
  /** Basic fields whose switch or "Required" differ from the live version. */
  basicFields: IBasicFieldSetting[]
}

const comparable = (element: IFormElement) =>
  JSON.stringify(draftBody([], [{ ...element, retired: false }]).elements[0], (key, value) =>
    key === 'order' ? undefined : value,
  )

/**
 * @param catalogue the basic-field catalogue. With it, the live rows are read as the API reads them
 *   (`normalizeBasicRows`), so a field the catalogue added after the live version was stored is not reported as
 *   the data source's change, exactly as Admin's "Changes" tab does (18 December 2026: "User: required").
 */
export const draftChanges = (
  draft: Pick<IFormDraftSave, 'basicFields' | 'elements'>,
  live?: Pick<IFormDraftSave, 'basicFields' | 'elements'>,
  catalogue?: IBasicField[],
): IDraftChanges => {
  const liveById = new Map((live?.elements ?? []).map((element) => [element.fieldId, element]))
  const changes: IDraftChanges = { added: [], changed: [], retired: [], askedAgain: [], basicFields: [] }
  for (const element of draft.elements) {
    const before = element.fieldId ? liveById.get(element.fieldId) : undefined
    if (!before) {
      if (!element.retired) {
        changes.added.push(element)
      }
      continue
    }
    if (element.retired && !before.retired) {
      changes.retired.push(element)
    } else if (!element.retired && before.retired) {
      changes.askedAgain.push(element)
    } else if (!element.retired && comparable(element) !== comparable(before)) {
      changes.changed.push(element)
    }
  }
  if (live) {
    const liveRows = new Map(
      (catalogue ? normalizeBasicRows(catalogue, live.basicFields) : live.basicFields).map((row) => [row.key, row]),
    )
    changes.basicFields = draft.basicFields.filter((row) => {
      // A live version stored before a basic field joined the catalogue asks it, and requires it only where the
      // catalogue always requires it (FDPG-7); without the catalogue, it is read as not required.
      const before = liveRows.get(row.key) ?? { enabled: true, required: false }
      return before.enabled !== row.enabled || before.required !== row.required
    })
  }
  return changes
}

/** Whether the draft changes nothing against the live version. */
export const hasNoChanges = (changes: IDraftChanges): boolean =>
  !changes.added.length &&
  !changes.changed.length &&
  !changes.retired.length &&
  !changes.askedAgain.length &&
  !changes.basicFields.length
