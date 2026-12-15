import type { IDictionaryVariable } from '@/types/data-dictionary.types'

/**
 * Whether page 3 shows the questionnaire warning for the chosen variables of one wave (FDPG-32; TMF/RKI, question 6).
 * Not every participant answered every questionnaire, so the warning shows when the chosen variables share no
 * questionnaire. Variables that list no questionnaire are left out, and so are the variables that list the data
 * source's questionnaire every participant answered (`answeredByAll`), if Admin set one: `SD` for the RKI Panel
 * (TMF/RKI, 14 December 2026), whose core variables list all five. The rule is per data source (FDPG-31). A warning,
 * never a block.
 */
export const needsQuestionnaireWarning = (
  chosen: Pick<IDictionaryVariable, 'questionnaires'>[],
  answeredByAll?: string,
): boolean => {
  // Admin enters the name by hand, so its case does not count: `sd` matches the file's `SD`.
  const everyone = answeredByAll?.trim().toLocaleLowerCase()
  const lists = chosen
    .map((variable) => variable.questionnaires ?? [])
    .filter(
      (list) => list.length > 0 && !(everyone && list.some((name) => name.trim().toLocaleLowerCase() === everyone)),
    )
  if (lists.length < 2) {
    return false
  }
  const [first, ...rest] = lists
  return !first.some((questionnaire) => rest.every((list) => list.includes(questionnaire)))
}
