import { describe, expect, it } from 'vitest'
import { needsQuestionnaireWarning } from '@/utils/questionnaire-warning.util'

const core = ['A', 'B', 'C', 'D', 'SD']
const chosen = (...lists: (string[] | undefined)[]) => lists.map((questionnaires) => ({ questionnaires }))

describe('needsQuestionnaireWarning (FDPG-32)', () => {
  it('stays quiet for no variable, one variable, or variables of one questionnaire', () => {
    expect(needsQuestionnaireWarning([])).toBe(false)
    expect(needsQuestionnaireWarning(chosen(['A']))).toBe(false)
    expect(needsQuestionnaireWarning(chosen(['A'], ['A']))).toBe(false)
  })

  it('warns when the chosen variables come from two or more questionnaires', () => {
    expect(needsQuestionnaireWarning(chosen(['A'], ['B']))).toBe(true)
    expect(needsQuestionnaireWarning(chosen(['A'], ['B'], ['C'], ['D']))).toBe(true)
  })

  it("leaves out the variables that list the data source's questionnaire every participant answered", () => {
    expect(needsQuestionnaireWarning(chosen(['A'], ['SD']), 'SD')).toBe(false)
    expect(needsQuestionnaireWarning(chosen(['A'], core), 'SD')).toBe(false)
    expect(needsQuestionnaireWarning(chosen(core, ['SD'], core), 'SD')).toBe(false)
    expect(needsQuestionnaireWarning(chosen(['A'], core, ['B']), 'SD')).toBe(true)
  })

  it('knows no such questionnaire when the data source has none set (FDPG-31)', () => {
    expect(needsQuestionnaireWarning(chosen(['A'], ['SD']))).toBe(true)
    expect(needsQuestionnaireWarning(chosen(['A'], core))).toBe(false)
    expect(needsQuestionnaireWarning(chosen(['X1'], ['X2']), 'SD')).toBe(true)
    expect(needsQuestionnaireWarning(chosen(['X1'], ['ALL'], ['X2']), 'ALL')).toBe(true)
    expect(needsQuestionnaireWarning(chosen(['X1'], ['ALL']), 'ALL')).toBe(false)
  })

  it('stays quiet while the chosen variables share a questionnaire', () => {
    expect(needsQuestionnaireWarning(chosen(['A', 'B'], ['B']))).toBe(false)
    expect(needsQuestionnaireWarning(chosen(['A', 'B'], ['B', 'C'], ['B', 'D']))).toBe(false)
    expect(needsQuestionnaireWarning(chosen(['A', 'B'], ['C', 'D']))).toBe(true)
  })

  it('matches the questionnaire everyone answered without regard to case or surrounding spaces', () => {
    expect(needsQuestionnaireWarning(chosen(['SD'], ['A'], ['B']), 'sd')).toBe(true)
    expect(needsQuestionnaireWarning(chosen(['SD'], ['A']), ' sd ')).toBe(false)
    expect(needsQuestionnaireWarning(chosen(['sd'], ['A']), 'SD')).toBe(false)
  })

  it('leaves out variables that list no questionnaire', () => {
    expect(needsQuestionnaireWarning(chosen(['A'], undefined, []))).toBe(false)
    expect(needsQuestionnaireWarning(chosen(undefined, ['A'], ['B']))).toBe(true)
  })
})
