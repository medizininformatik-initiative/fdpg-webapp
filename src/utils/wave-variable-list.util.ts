import type { IDictionaryVariable, IResearcherWaveFile, IWaveSelection } from '@/types/data-dictionary.types'

/** One `level_2` group of the list on page 3 (FDPG-32). */
export interface IVariableTopic {
  level2: string
  variables: IDictionaryVariable[]
}

/** One `level_1` chapter of the list: two levels only (TMF/RKI, 10 December 2026, question 8). */
export interface IVariableChapter {
  level1: string
  topics: IVariableTopic[]
}

/** What the list shows of a wave: the search over name and text, and the questionnaire filter (empty: all). */
export interface IVariableFilter {
  search: string
  questionnaire: string
}

/** A wave the researcher can tick: the current release, or the file the application already holds for it. */
export interface IWaveOption {
  fileId: string
  wave: string | null
  version: string
  /** Unknown for a held file the list does not name. */
  variableCount?: number
  questionnaires: string[]
}

const normalise = (text: string) => text.toLocaleLowerCase('de').normalize('NFKD').replace(/\p{M}/gu, '')

/**
 * The variables the list shows: those whose name or text holds the search, and that list the chosen questionnaire.
 * A variable shows under each questionnaire it lists (TMF/RKI, 14 December 2026); the questionnaire is a filter,
 * never a level of the list (question 7).
 */
export const filterVariables = (
  variables: readonly IDictionaryVariable[],
  { search, questionnaire }: IVariableFilter,
): IDictionaryVariable[] => {
  const words = normalise(search).split(/\s+/).filter(Boolean)
  return variables.filter((variable) => {
    if (questionnaire && !(variable.questionnaires ?? []).includes(questionnaire)) {
      return false
    }
    if (!words.length) {
      return true
    }
    const haystack = normalise(`${variable.name} ${variable.text ?? ''}`)
    return words.every((word) => haystack.includes(word))
  })
}

/** The variables under their `level_1` chapter and `level_2` topic, both in the file's order. */
export const groupVariables = (variables: readonly IDictionaryVariable[]): IVariableChapter[] => {
  const chapters: IVariableChapter[] = []
  for (const variable of variables) {
    const level1 = variable.level1 ?? ''
    const level2 = variable.level2 ?? ''
    let chapter = chapters.find((candidate) => candidate.level1 === level1)
    if (!chapter) {
      chapter = { level1, topics: [] }
      chapters.push(chapter)
    }
    let topic = chapter.topics.find((candidate) => candidate.level2 === level2)
    if (!topic) {
      topic = { level2, variables: [] }
      chapter.topics.push(topic)
    }
    topic.variables.push(variable)
  }
  return chapters
}

/**
 * The waves page 3 offers, newest first: each wave's current release, unless the application already holds another
 * file of that wave, which it keeps (FDPG-32: a new release does not change an application).
 */
export const waveOptionsOf = (
  released: readonly IResearcherWaveFile[],
  held: readonly IWaveSelection[] | undefined,
): IWaveOption[] =>
  released.map((file) => {
    const own = (held ?? []).find((selection) => (selection.wave ?? null) === (file.wave ?? null))
    if (own && own.fileId !== file._id) {
      return { fileId: own.fileId, wave: file.wave, version: own.version ?? '', questionnaires: [] }
    }
    return {
      fileId: file._id,
      wave: file.wave,
      version: file.version,
      variableCount: file.variableCount,
      questionnaires: file.questionnaires,
    }
  })

/** The chosen variables of a selection, in the order chosen, as the file describes them. */
export const chosenVariablesOf = (
  selection: Pick<IWaveSelection, 'variables'> | undefined,
  variables: readonly IDictionaryVariable[],
): IDictionaryVariable[] => {
  const byName = new Map(variables.map((variable) => [variable.name, variable]))
  return (selection?.variables ?? []).map((name) => byName.get(name) ?? { name })
}

/** A selection with one variable ticked or unticked; the other selections stay as they are. */
export const toggleVariable = (
  selections: readonly IWaveSelection[],
  option: Pick<IWaveOption, 'fileId' | 'wave' | 'version'>,
  name: string,
  chosen: boolean,
): IWaveSelection[] => {
  const existing = selections.find((selection) => selection.fileId === option.fileId)
  const base: IWaveSelection = existing ?? {
    fileId: option.fileId,
    wave: option.wave,
    version: option.version,
    variables: [],
  }
  const without = base.variables.filter((variable) => variable !== name)
  const updated = { ...base, variables: chosen ? [...without, name] : without }
  return existing
    ? selections.map((selection) => (selection === existing ? updated : selection))
    : [...selections, updated]
}

/** A value of the file as it is, for the details: text as given, anything else as JSON. */
export const showValue = (value: unknown): string =>
  typeof value === 'string' ? value : value === undefined ? '' : JSON.stringify(value)
