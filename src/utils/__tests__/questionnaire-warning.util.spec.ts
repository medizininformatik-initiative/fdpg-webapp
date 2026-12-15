import { describe, expect, it } from 'vitest'
import { needsQuestionnaireWarning } from '@/utils/questionnaire-warning.util'

const core = ['A', 'B', 'C', 'D', 'SD']
const chosen = (...lists: (string[] | undefined)[]) => lists.map((questionnaires) => ({ questionnaires }))

describe('needsQuestionnaireWarning', () => {
  it('stays quiet for nothing, one variable, or variables of one questionnaire', () => {
    expect(needsQuestionnaireWarning([])).toBe(false)
    expect(needsQuestionnaireWarning(chosen(['A']))).toBe(false)
    expect(needsQuestionnaireWarning(chosen(['A'], ['A']))).toBe(false)
  })

  it('warns for variables of two questionnaires of A to D', () => {
    expect(needsQuestionnaireWarning(chosen(['A'], ['B']))).toBe(true)
    expect(needsQuestionnaireWarning(chosen(['A'], ['B'], ['C'], ['D']))).toBe(true)
  })

  it('leaves out SD and the core variables, which list all five', () => {
    expect(needsQuestionnaireWarning(chosen(['A'], ['SD']))).toBe(false)
    expect(needsQuestionnaireWarning(chosen(['A'], core))).toBe(false)
    expect(needsQuestionnaireWarning(chosen(core, ['SD'], core))).toBe(false)
    expect(needsQuestionnaireWarning(chosen(['A'], core, ['B']))).toBe(true)
  })

  it('stays quiet while the lists share a questionnaire', () => {
    expect(needsQuestionnaireWarning(chosen(['A', 'B'], ['B']))).toBe(false)
    expect(needsQuestionnaireWarning(chosen(['A', 'B'], ['B', 'C'], ['B', 'D']))).toBe(false)
    expect(needsQuestionnaireWarning(chosen(['A', 'B'], ['C', 'D']))).toBe(true)
  })

  it('leaves out variables that list no questionnaire', () => {
    expect(needsQuestionnaireWarning(chosen(['A'], undefined, []))).toBe(false)
    expect(needsQuestionnaireWarning(chosen(undefined, ['A'], ['B']))).toBe(true)
  })
})
