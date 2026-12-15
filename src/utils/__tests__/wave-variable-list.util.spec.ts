import { describe, expect, it } from 'vitest'
import { WaveFileStatus, type IDictionaryVariable, type IResearcherWaveFile } from '@/types/data-dictionary.types'
import {
  chosenVariablesOf,
  filterVariables,
  groupVariables,
  showValue,
  toggleVariable,
  waveOptionsOf,
} from '@/utils/wave-variable-list.util'

const v = (name: string, text: string, level1: string, level2: string, questionnaires?: string[]) =>
  ({ name, text, level1, level2, questionnaires }) as IDictionaryVariable

const variables = [
  v('age', 'Alter in Jahren', 'Alter und Geschlecht', 'Alter', ['A', 'B', 'C', 'D', 'SD']),
  v('gad1', 'Nervosität, Ängstlichkeit', 'Psychische Gesundheit', 'GAD-7', ['A']),
  v('sex', 'Geschlecht', 'Alter und Geschlecht', 'Geschlecht', ['A', 'B', 'C', 'D', 'SD']),
  v('phq1', 'Wenig Interesse', 'Psychische Gesundheit', 'PHQ-9', ['B']),
  v('flag', 'Fragebogen vorhanden', 'Technisch', '', undefined),
]

const file = (id: string, wave: string | null, version: string): IResearcherWaveFile => ({
  _id: id,
  wave,
  version,
  status: WaveFileStatus.Released,
  variableCount: 3,
  questionnaires: ['A'],
})

describe('wave-variable-list.util (FDPG-32)', () => {
  it('searches name and text, every word, without case or accents', () => {
    expect(filterVariables(variables, { search: 'GAD', questionnaire: '' }).map((x) => x.name)).toEqual(['gad1'])
    expect(filterVariables(variables, { search: 'nervositat', questionnaire: '' }).map((x) => x.name)).toEqual(['gad1'])
    expect(filterVariables(variables, { search: 'alter jahren', questionnaire: '' }).map((x) => x.name)).toEqual([
      'age',
    ])
    expect(filterVariables(variables, { search: '  ', questionnaire: '' })).toHaveLength(5)
  })

  it('filters by questionnaire, showing a variable under each questionnaire it lists', () => {
    expect(filterVariables(variables, { search: '', questionnaire: 'B' }).map((x) => x.name)).toEqual([
      'age',
      'sex',
      'phq1',
    ])
    expect(filterVariables(variables, { search: 'wenig', questionnaire: 'A' })).toEqual([])
  })

  it('groups by level_1 and level_2 in the order of the file, two levels only', () => {
    const chapters = groupVariables(variables)
    expect(chapters.map((chapter) => chapter.level1)).toEqual([
      'Alter und Geschlecht',
      'Psychische Gesundheit',
      'Technisch',
    ])
    expect(chapters[0].topics.map((topic) => [topic.level2, topic.variables.map((x) => x.name)])).toEqual([
      ['Alter', ['age']],
      ['Geschlecht', ['sex']],
    ])
    expect(chapters[2].topics).toEqual([{ level2: '', variables: [variables[4]] }])
  })

  it("offers each wave's current release, or the file the application already holds", () => {
    const released = [file('f24b', '2024', '1.1'), file('f23', '2023', '1.0')]
    expect(waveOptionsOf(released, undefined).map((o) => [o.fileId, o.version, o.variableCount])).toEqual([
      ['f24b', '1.1', 3],
      ['f23', '1.0', 3],
    ])
    const held = [{ fileId: 'f24a', wave: '2024', version: '1.0', variables: ['age'] }]
    expect(waveOptionsOf(released, held)[0]).toEqual({
      fileId: 'f24a',
      wave: '2024',
      version: '1.0',
      questionnaires: [],
    })
  })

  it('ticks and unticks a variable, adding the selection of a file on the first tick', () => {
    const option = { fileId: 'f', wave: null, version: '2.0' }
    const first = toggleVariable([], option, 'age', true)
    expect(first).toEqual([{ fileId: 'f', wave: null, version: '2.0', variables: ['age'] }])
    const second = toggleVariable(first, option, 'sex', true)
    expect(second[0].variables).toEqual(['age', 'sex'])
    expect(toggleVariable(second, option, 'age', true)[0].variables).toEqual(['sex', 'age'])
    expect(toggleVariable(second, option, 'age', false)[0].variables).toEqual(['sex'])
    const other = { fileId: 'g', wave: '2023', version: '1', variables: ['x'] }
    expect(toggleVariable([other, ...second], option, 'age', false)).toEqual([
      other,
      { fileId: 'f', wave: null, version: '2.0', variables: ['sex'] },
    ])
  })

  it('lists the chosen variables in the order chosen, by name when the file is not loaded', () => {
    expect(chosenVariablesOf({ variables: ['sex', 'age'] }, variables).map((x) => x.text)).toEqual([
      'Geschlecht',
      'Alter in Jahren',
    ])
    expect(chosenVariablesOf({ variables: ['sex'] }, [])).toEqual([{ name: 'sex' }])
    expect(chosenVariablesOf(undefined, variables)).toEqual([])
  })

  it('shows a value of the file as it is', () => {
    expect(showValue('-97')).toBe('-97')
    expect(showValue(18)).toBe('18')
    expect(showValue(undefined)).toBe('')
  })
})
