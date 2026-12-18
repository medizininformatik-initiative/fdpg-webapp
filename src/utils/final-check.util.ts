import type { IDataSourceGuideTexts, IFinalCheckBlockers, IFinalCheckPart, IGuideVersion } from '@/types/guide.types'

/**
 * The statements page 9 still waits for: every released shared statement and every statement of a chosen data
 * source must be ticked (FDPG-6).
 */
export const countOpenStatements = (
  guide: IGuideVersion | undefined,
  confirmedStatementIds: readonly string[],
  dataSources: readonly Pick<IDataSourceGuideTexts, 'statements'>[] = [],
): number =>
  [...(guide?.statements ?? []), ...dataSources.flatMap((source) => source.statements)].filter(
    (statement) => !confirmedStatementIds.includes(statement.statementId),
  ).length

/** Why "Submit application" on page 9 is not possible yet. */
export const getFinalCheckBlockers = (input: {
  parts: readonly IFinalCheckPart[]
  guide: IGuideVersion | undefined
  confirmedStatementIds: readonly string[]
  /** The chosen data sources' statements (FDPG-6). */
  dataSources?: readonly Pick<IDataSourceGuideTexts, 'statements'>[]
  hasOpenTasks: boolean
  isSaved: boolean
}): IFinalCheckBlockers => ({
  missingAnswers: input.parts.reduce((sum, part) => sum + part.missing.length, 0),
  openStatements: countOpenStatements(input.guide, input.confirmedStatementIds, input.dataSources),
  openTasks: input.hasOpenTasks,
  notSaved: !input.isSaved,
})

export const canHandIn = (blockers: IFinalCheckBlockers): boolean =>
  !blockers.missingAnswers && !blockers.openStatements && !blockers.openTasks && !blockers.notSaved

/** The visible text of cleaned formatted text, for a screen reader's label. */
export const plainTextOf = (html: string): string =>
  new DOMParser()
    // A paragraph, list item, heading or line break ends with a space, so words of two paragraphs stay apart.
    .parseFromString(html.replace(/<\/(p|li|h[1-3])>|<br\s*\/?>/gi, '$& '), 'text/html')
    .body.textContent?.replace(/\s+/g, ' ')
    .trim() ?? ''

/**
 * A label's text without what screen readers skip, such as the required marker "*": every answer page 9 lists is
 * required, so basic fields show no "*" there, like the data source's own questions (18 December 2026).
 */
export const visibleLabelText = (label: Element): string => {
  const copy = label.cloneNode(true) as Element
  copy.querySelectorAll('[aria-hidden="true"]').forEach((hidden) => hidden.remove())
  return copy.textContent?.replace(/\s+/g, ' ').trim() ?? ''
}
