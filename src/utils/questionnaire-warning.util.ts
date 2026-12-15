import type { IDictionaryVariable } from '@/types/data-dictionary.types'

/**
 * The RKI Panel's questionnaire that every participant of a wave answered. A variable that lists it, such as a core
 * variable listing all five (`['A', 'B', 'C', 'D', 'SD']`), is there for everyone (TMF/RKI, 10 and 14 December 2026).
 */
export const QUESTIONNAIRE_ANSWERED_BY_ALL = 'SD'

/**
 * Whether page 3 shows the questionnaire warning for the chosen variables of one wave (FDPG-32; TMF/RKI, question 6).
 * Not every participant answered every questionnaire, so the warning shows when the chosen variables share no
 * questionnaire. Variables that list `SD`, and variables that list no questionnaire, are left out. A warning, never a
 * block.
 */
export const needsQuestionnaireWarning = (chosen: Pick<IDictionaryVariable, 'questionnaires'>[]): boolean => {
  const lists = chosen
    .map((variable) => variable.questionnaires ?? [])
    .filter((list) => list.length > 0 && !list.includes(QUESTIONNAIRE_ANSWERED_BY_ALL))
  if (lists.length < 2) {
    return false
  }
  const [first, ...rest] = lists
  return !first.some((questionnaire) => rest.every((list) => list.includes(questionnaire)))
}
