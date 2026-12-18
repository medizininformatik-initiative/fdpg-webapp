import { GuideState, type IFinalCheckPart, type IGuideVersion } from '@/types/guide.types'
import { describe, expect, it } from 'vitest'
import {
  canHandIn,
  countOpenStatements,
  getFinalCheckBlockers,
  plainTextOf,
  visibleLabelText,
} from '../final-check.util'

const guide: IGuideVersion = {
  state: GuideState.Released,
  version: 2,
  blocks: [],
  statements: [
    { statementId: 'a', text: { en: '<p>A</p>' } },
    { statementId: 'b', text: { en: '<p>B</p>' } },
  ],
}
const complete: IFinalCheckPart[] = [{ key: 'shared', label: 'Shared', missing: [] }]

describe('final-check.util (FDPG-6)', () => {
  it('counts the statements not ticked yet', () => {
    expect(countOpenStatements(guide, [])).toBe(2)
    expect(countOpenStatements(guide, ['b', 'unknown'])).toBe(1)
    expect(countOpenStatements(guide, ['a', 'b'])).toBe(0)
    expect(countOpenStatements(undefined, [])).toBe(0)
    // FDPG-6: a chosen data source's statements count next to the shared ones, also without a shared guide.
    const fromSource = [{ statements: [{ statementId: 'd', text: { en: 'Mine' } }] }]
    expect(countOpenStatements(guide, ['a', 'b'], fromSource)).toBe(1)
    expect(countOpenStatements(undefined, ['d'], fromSource)).toBe(0)
  })

  it('allows the hand-in only when nothing is missing', () => {
    const ready = getFinalCheckBlockers({
      parts: complete,
      guide,
      confirmedStatementIds: ['a', 'b'],
      hasOpenTasks: false,
      isSaved: true,
    })
    expect(ready).toEqual({ missingAnswers: 0, openStatements: 0, openTasks: false, notSaved: false })
    expect(canHandIn(ready)).toBe(true)

    expect(canHandIn({ ...ready, openStatements: 1 })).toBe(false)
    expect(canHandIn({ ...ready, missingAnswers: 1 })).toBe(false)
    expect(canHandIn({ ...ready, openTasks: true })).toBe(false)
    expect(canHandIn({ ...ready, notSaved: true })).toBe(false)
  })

  it('counts missing answers over every part', () => {
    const blockers = getFinalCheckBlockers({
      parts: [
        { key: 'shared', label: 'Shared', missing: [{ step: 5, prop: 'a', label: 'A' }] },
        {
          key: 'GEMTEX',
          label: 'GEMTEX',
          missing: [
            { step: 1, prop: 'b', label: 'B' },
            { step: 1, prop: 'c', label: 'C' },
          ],
        },
      ],
      guide: undefined,
      confirmedStatementIds: [],
      hasOpenTasks: false,
      isSaved: false,
    })
    expect(blockers).toEqual({ missingAnswers: 3, openStatements: 0, openTasks: false, notSaved: true })
  })

  it('reads the visible text of formatted text', () => {
    expect(plainTextOf('<p>I <strong>agree</strong></p><p>to <a href="https://example.org">this</a>.</p>')).toBe(
      'I agree to this.',
    )
    expect(plainTextOf('<p>  two   spaces </p>')).toBe('two spaces')
    expect(plainTextOf('<p>one<br />two</p>')).toBe('one two')
  })
})

describe('visibleLabelText (page 9, 18 December 2026)', () => {
  it('leaves out the required marker, which screen readers skip as well', () => {
    const label = document.createElement('label')
    label.innerHTML = '<span class="label-name"> Project title <i aria-hidden="true">*</i></span>'
    expect(visibleLabelText(label)).toBe('Project title')
  })
})
