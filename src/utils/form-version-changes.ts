import type { ILocalizedText } from '@/types/data-source-config.types'
import type {
  IBasicField,
  IBasicFieldSetting,
  IFormElement,
  IFormElementOption,
  IVariablesSettings,
} from '@/types/form-definition.types'
import type { IFinalCheckStatement, IGuideBlock } from '@/types/guide.types'
import { normalizeBasicRows } from '@/utils/form-editor.util'
import { localizedText } from '@/utils/localized-text.util'

/**
 * What a requested form version changes against the last released one (FDPG-17, "Changes" tab of Admin's release
 * review): questions added, removed and changed per page, basic fields switched, page 3's free-text settings, and
 * the data source's notes (page 2) and statements (page 9). Each change says in plain words what changed, as a text
 * key with its values; the page fills in the words.
 */

export type FormChangeType = 'added' | 'removed' | 'changed'

/** One line of what changed: the text key `admin.releases_changes_<key>` and its values. */
export interface IFormChangeDetail {
  key: string
  params?: Record<string, string | number>
}

export type FormChangeItem =
  | { kind: 'question'; fieldId: string; label?: ILocalizedText }
  | { kind: 'basicField'; key: string }
  | { kind: 'freeText' }
  | { kind: 'notes' }
  | { kind: 'statement'; text?: ILocalizedText }

export interface IFormChange {
  type: FormChangeType
  item: FormChangeItem
  /** The wizard page the change sits on (2 to 9). */
  page: number
  details: IFormChangeDetail[]
}

/** The parts of a form version the comparison reads. */
export interface IComparedForm {
  basicFields?: IBasicFieldSetting[]
  elements?: IFormElement[]
  variables?: IVariablesSettings
  notes?: IGuideBlock[]
  statements?: IFinalCheckStatement[]
}

const GUIDE_PAGE = 2
const VARIABLES_PAGE = 3
const FINAL_CHECK_PAGE = 9

/** Element fields with a sentence of their own; every other difference reads "other settings". */
const NAMED_FIELDS = new Set([
  'label',
  'help',
  'text',
  'example',
  'required',
  'maxLength',
  'type',
  'condition',
  'options',
  'page',
])
/** Fields that never count as a change: identity, position on the page, retirement (handled as removal). */
const IGNORED_FIELDS = new Set(['fieldId', 'order', 'retired', '_id'])

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

/** A localized text counts as unchanged when both languages read the same, blank or missing alike. */
const sameText = (a?: ILocalizedText, b?: ILocalizedText) =>
  (a?.de?.trim() ?? '') === (b?.de?.trim() ?? '') && (a?.en?.trim() ?? '') === (b?.en?.trim() ?? '')

/** Formatted text as one plain line, short enough for a table cell. */
export const plainExcerpt = (html: string, max = 120): string => {
  const plain = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
  return plain.length > max ? `${plain.slice(0, max - 1)}…` : plain
}

const conditionOf = (element: IFormElement) =>
  element.condition
    ? { fieldId: element.condition.fieldId, optionIds: [...element.condition.optionIds].sort() }
    : undefined

const optionChanges = (
  before: IFormElementOption[] = [],
  after: IFormElementOption[] = [],
  locale: string,
): IFormChangeDetail[] => {
  const details: IFormChangeDetail[] = []
  const earlier = new Map(before.filter((option) => option.optionId).map((option) => [option.optionId!, option]))
  const later = new Set(after.map((option) => option.optionId))
  for (const option of after) {
    const name = localizedText(option.label, locale)
    const old = option.optionId ? earlier.get(option.optionId) : undefined
    if (!old) {
      details.push({ key: 'optionAdded', params: { option: name } })
      continue
    }
    if (!sameText(old.label, option.label)) {
      details.push({ key: 'optionRenamed', params: { before: localizedText(old.label, locale), after: name } })
    }
    if (!sameText(old.help, option.help)) {
      details.push({ key: 'optionHelp', params: { option: name } })
    }
    if (Boolean(old.specify) !== Boolean(option.specify)) {
      details.push({ key: option.specify ? 'optionSpecifyOn' : 'optionSpecifyOff', params: { option: name } })
    }
  }
  for (const option of before) {
    if (option.optionId && !later.has(option.optionId)) {
      details.push({ key: 'optionRemoved', params: { option: localizedText(option.label, locale) } })
    }
  }
  return details
}

const elementChanges = (before: IFormElement, after: IFormElement, locale: string): IFormChangeDetail[] => {
  const details: IFormChangeDetail[] = []
  if (before.page !== after.page) {
    details.push({ key: 'movedFromPage', params: { page: before.page } })
  }
  if (before.type !== after.type) {
    details.push({ key: 'type' })
  }
  if (!sameText(before.label, after.label)) {
    details.push({ key: 'label', params: { before: localizedText(before.label, locale) } })
  }
  if (!sameText(before.help, after.help)) {
    details.push({ key: 'help' })
  }
  if (!sameText(before.text, after.text)) {
    details.push({ key: 'text' })
  }
  if (!sameText(before.example, after.example)) {
    details.push({ key: 'example' })
  }
  if (Boolean(before.required) !== Boolean(after.required)) {
    details.push({ key: after.required ? 'nowRequired' : 'nowOptional' })
  }
  if ((before.maxLength ?? null) !== (after.maxLength ?? null) && before.maxLength && after.maxLength) {
    details.push({ key: 'maxLength', params: { before: before.maxLength, after: after.maxLength } })
  }
  if (!same(conditionOf(before), conditionOf(after))) {
    details.push({ key: 'condition' })
  }
  details.push(...optionChanges(before.options, after.options, locale))
  // Settings added later (group, format, width, emphasis, FDPG-10) are named together.
  const keys = new Set([...Object.keys(before), ...Object.keys(after)])
  const otherChanged = [...keys].some(
    (key) =>
      !NAMED_FIELDS.has(key) &&
      !IGNORED_FIELDS.has(key) &&
      !same((before as unknown as Record<string, unknown>)[key], (after as unknown as Record<string, unknown>)[key]),
  )
  if (otherChanged) {
    details.push({ key: 'otherSettings' })
  }
  return details
}

const questionItem = (element: IFormElement): FormChangeItem => ({
  kind: 'question',
  fieldId: element.fieldId ?? '',
  label: element.label,
})

const questionChanges = (before: IFormElement[], after: IFormElement[], locale: string): IFormChange[] => {
  const live = (elements: IFormElement[]) => elements.filter((element) => !element.retired && element.fieldId)
  const earlier = new Map(live(before).map((element) => [element.fieldId!, element]))
  const later = new Map(live(after).map((element) => [element.fieldId!, element]))
  const changes: IFormChange[] = []
  for (const element of [...live(after)].sort((a, b) => a.page - b.page || a.order - b.order)) {
    const old = earlier.get(element.fieldId!)
    if (!old) {
      changes.push({ type: 'added', item: questionItem(element), page: element.page, details: [{ key: 'added' }] })
      continue
    }
    const details = elementChanges(old, element, locale)
    if (details.length) {
      changes.push({ type: 'changed', item: questionItem(element), page: element.page, details })
    }
  }
  for (const element of live(before)) {
    if (!later.has(element.fieldId!)) {
      changes.push({ type: 'removed', item: questionItem(element), page: element.page, details: [{ key: 'removed' }] })
    }
  }
  return changes
}

const basicFieldChanges = (before: IComparedForm, after: IComparedForm, catalogue: IBasicField[]): IFormChange[] => {
  const earlier = new Map(normalizeBasicRows(catalogue, before.basicFields ?? []).map((row) => [row.key, row]))
  const later = new Map(normalizeBasicRows(catalogue, after.basicFields ?? []).map((row) => [row.key, row]))
  // "Type of use" is a question with the data source's options; its changes are listed with the questions.
  const asQuestions = new Set((after.elements ?? []).map((element) => element.basicField).filter(Boolean))
  return catalogue
    .filter((field) => !asQuestions.has(field.key as 'typeOfUse'))
    .flatMap((field) => {
      const old = earlier.get(field.key)
      const now = later.get(field.key)
      if (!old || !now) {
        return []
      }
      const details: IFormChangeDetail[] = []
      if (old.enabled !== now.enabled) {
        details.push({ key: now.enabled ? 'switchedOn' : 'switchedOff' })
      } else if (now.enabled && old.required !== now.required) {
        details.push({ key: now.required ? 'nowRequired' : 'nowOptional' })
      }
      return details.length
        ? [
            {
              type: 'changed' as const,
              item: { kind: 'basicField' as const, key: field.key },
              page: field.page,
              details,
            },
          ]
        : []
    })
}

const freeTextChanges = (before?: IVariablesSettings, after?: IVariablesSettings): IFormChange[] => {
  const details: IFormChangeDetail[] = []
  if (!sameText(before?.methodCDescription, after?.methodCDescription)) {
    details.push({ key: 'methodCDescription' })
  }
  if (!sameText(before?.freeTextLabel, after?.freeTextLabel)) {
    details.push({ key: 'freeTextLabel' })
  }
  if (!sameText(before?.freeTextInfo, after?.freeTextInfo)) {
    details.push({ key: 'freeTextInfo' })
  }
  if (Boolean(before?.freeTextRequired) !== Boolean(after?.freeTextRequired)) {
    details.push({ key: after?.freeTextRequired ? 'nowRequired' : 'nowOptional' })
  }
  return details.length ? [{ type: 'changed', item: { kind: 'freeText' }, page: VARIABLES_PAGE, details }] : []
}

const notesChanges = (before: IGuideBlock[] = [], after: IGuideBlock[] = []): IFormChange[] => {
  if (same(before, after)) {
    return []
  }
  if (!before.length) {
    return [{ type: 'added', item: { kind: 'notes' }, page: GUIDE_PAGE, details: [{ key: 'notesAdded' }] }]
  }
  if (!after.length) {
    return [{ type: 'removed', item: { kind: 'notes' }, page: GUIDE_PAGE, details: [{ key: 'notesRemoved' }] }]
  }
  return [{ type: 'changed', item: { kind: 'notes' }, page: GUIDE_PAGE, details: [{ key: 'notesChanged' }] }]
}

const statementChanges = (before: IFinalCheckStatement[] = [], after: IFinalCheckStatement[] = []): IFormChange[] => {
  const earlier = new Map(before.filter((one) => one.statementId).map((one) => [one.statementId!, one]))
  const later = new Set(after.map((one) => one.statementId))
  const changes: IFormChange[] = []
  for (const statement of after) {
    const old = statement.statementId ? earlier.get(statement.statementId) : undefined
    const item: FormChangeItem = { kind: 'statement', text: statement.text }
    if (!old) {
      changes.push({ type: 'added', item, page: FINAL_CHECK_PAGE, details: [{ key: 'added' }] })
    } else if (!sameText(old.text, statement.text)) {
      changes.push({ type: 'changed', item, page: FINAL_CHECK_PAGE, details: [{ key: 'text' }] })
    }
  }
  for (const statement of before) {
    if (statement.statementId && !later.has(statement.statementId)) {
      changes.push({
        type: 'removed',
        item: { kind: 'statement', text: statement.text },
        page: FINAL_CHECK_PAGE,
        details: [{ key: 'statementRemoved' }],
      })
    }
  }
  return changes
}

/** Within a page: basic fields, then the free text, then the questions, then notes and statements. */
const KIND_ORDER: Record<FormChangeItem['kind'], number> = {
  basicField: 0,
  freeText: 1,
  question: 2,
  notes: 3,
  statement: 4,
}

/**
 * Compares a requested form version with the last released one.
 * @param before the last released version
 * @param after the requested version
 * @param catalogue the basic-field catalogue, for each field's page and default
 * @param locale the reader's language, for the option names in the details
 */
export const compareFormVersions = (
  before: IComparedForm,
  after: IComparedForm,
  catalogue: IBasicField[],
  locale: string,
): IFormChange[] => {
  const changes = [
    ...basicFieldChanges(before, after, catalogue),
    ...freeTextChanges(before.variables, after.variables),
    ...questionChanges(before.elements ?? [], after.elements ?? [], locale),
    ...notesChanges(before.notes, after.notes),
    ...statementChanges(before.statements, after.statements),
  ]
  // A stable sort keeps the questions in their order on the page.
  return changes
    .map((change, index) => ({ change, index }))
    .sort(
      (a, b) =>
        a.change.page - b.change.page ||
        KIND_ORDER[a.change.item.kind] - KIND_ORDER[b.change.item.kind] ||
        a.index - b.index,
    )
    .map(({ change }) => change)
}
