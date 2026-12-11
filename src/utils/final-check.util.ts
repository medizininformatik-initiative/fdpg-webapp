import type { IFinalCheckBlockers, IFinalCheckPart, IGuideVersion } from '@/types/guide.types'

/** The statements page 9 still waits for: every released statement must be ticked (FDPG-6). */
export const countOpenStatements = (
  guide: IGuideVersion | undefined,
  confirmedStatementIds: readonly string[],
): number =>
  (guide?.statements ?? []).filter((statement) => !confirmedStatementIds.includes(statement.statementId)).length

/** Why "Submit application" on page 9 is not possible yet. */
export const getFinalCheckBlockers = (input: {
  parts: readonly IFinalCheckPart[]
  guide: IGuideVersion | undefined
  confirmedStatementIds: readonly string[]
  hasOpenTasks: boolean
  isSaved: boolean
}): IFinalCheckBlockers => ({
  missingAnswers: input.parts.reduce((sum, part) => sum + part.missing.length, 0),
  openStatements: countOpenStatements(input.guide, input.confirmedStatementIds),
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
