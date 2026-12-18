import type { IConfiguredPrintPart } from '@/types/configured-print-part.types'
import { FormElementType, type IFormElement } from '@/types/form-definition.types'
import { type ConfiguredAnswers, chosenOptionIds, dateRangeOf, specifyKey } from '@/utils/configured-form'
import { getLocaleDateString } from '@/utils/date.util'
import { localizedText } from '@/utils/localized-text.util'

/**
 * The basic fields the application's configured data source switched off (review finding B4): the review page and
 * the PDF leave them out, as the wizard does not ask them. A field counts as off only when every part's form is
 * read and switches it off, the rule of `use-configured-form-check.ts`. MII and DIfE applications have no parts,
 * so nothing is hidden for them.
 */
export const hiddenBasicFieldKeys = (parts: IConfiguredPrintPart[] = []): Set<string> => {
  if (!parts.length || parts.some((part) => !part.form)) {
    return new Set()
  }
  const keys = new Set(parts.flatMap((part) => part.form!.basicFields.map((row) => row.key)))
  return new Set(
    [...keys].filter((key) =>
      parts.every((part) => part.form!.basicFields.find((row) => row.key === key)?.enabled === false),
    ),
  )
}

/** A print card without the terms whose first value is a hidden basic field, such as `projectDuration`. */
export const withoutHiddenTerms = <T extends { terms?: unknown[] }>(card: T, hidden: ReadonlySet<string>): T => {
  if (!hidden.size || !card.terms) {
    return card
  }
  const terms = (card.terms as { definitions?: { key?: unknown }[][] }[]).filter(
    (term) => !hidden.has(String(term.definitions?.[0]?.[0]?.key ?? '')),
  )
  return { ...card, terms }
}

/**
 * One answer as text, for the read-only summary: the labels of the chosen options with the "please specify" text,
 * the date in the reader's format, a date range as "from - to", the entries of a list with suggestions (FDPG-10), or
 * the text as typed. Empty when the question has no answer.
 */
export const answerText = (element: IFormElement, answers: ConfiguredAnswers, locale: string): string => {
  const value = answers[element.fieldId!]
  switch (element.type) {
    case FormElementType.SingleChoice:
    case FormElementType.MultipleChoice:
    case FormElementType.Dropdown: {
      const chosen = chosenOptionIds(element, value)
      const specify = answers[specifyKey(element.fieldId!)]
      return (element.options ?? [])
        .filter((option) => option.optionId && chosen.includes(option.optionId))
        .map((option) => {
          const label = localizedText(option.label, locale)
          return option.specify && typeof specify === 'string' && specify.trim() ? `${label}: ${specify.trim()}` : label
        })
        .join(', ')
    }
    case FormElementType.Date:
      // Dates read DD.MM.YYYY in every screen language, as the form and MII's details page show them (18 December 2026).
      return typeof value === 'string' && value ? getLocaleDateString(value) : ''
    case FormElementType.DateRange: {
      const { from, to } = dateRangeOf(value)
      if (!from && !to) {
        return ''
      }
      const date = (text: string) => (text ? getLocaleDateString(text) : '…')
      return `${date(from)} - ${date(to)}`
    }
    case FormElementType.SuggestList:
      return Array.isArray(value) ? value.filter((entry) => typeof entry === 'string').join(', ') : ''
    default:
      return typeof value === 'string' ? value : ''
  }
}

/**
 * Today's sections with the basic fields the configured data source switched off left out (review finding B4):
 * "Project responsible" as a whole, and the switched-off rows of "General project information". Any other section
 * stays as it is; with nothing hidden, the same sections come back.
 */
export const withoutHiddenBasicFields = <S extends { key: unknown; kind: string; shouldHide?: boolean }>(
  sections: S[],
  hidden: ReadonlySet<string>,
): S[] => {
  if (!hidden.size) {
    return sections
  }
  return sections.map((section) => {
    if (section.key === 'projectResponsible' && hidden.has('projectResponsible')) {
      return { ...section, shouldHide: true }
    }
    if (section.key === 'userProject' && section.kind === 'object') {
      const mapping = (section as unknown as { mapping: { key?: unknown; terms?: unknown[] }[] }).mapping
      return {
        ...section,
        mapping: mapping.map((card) =>
          card.key === 'generalProjectInformation' ? withoutHiddenTerms(card, hidden) : card,
        ),
      }
    }
    return section
  })
}
