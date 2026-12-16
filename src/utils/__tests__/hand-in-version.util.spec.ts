import { handedInVersionLabel, nextHandInVersionLabel } from '@/utils/hand-in-version.util'
import { describe, expect, it } from 'vitest'

describe('hand-in version labels (FDPG-6)', () => {
  it('announces 0.1 for the first hand-in of a configured application, whatever the saves counted', () => {
    expect(nextHandInVersionLabel({ mayor: 0, minor: 12 }, false, true)).toBe('0.1')
    expect(nextHandInVersionLabel(undefined, false, true)).toBe('0.1')
  })

  it('announces the next minor number for a later hand-in of a configured application', () => {
    expect(nextHandInVersionLabel({ mayor: 0, minor: 4 }, true, true)).toBe('0.5')
  })

  it("announces today's major number for MII, old DIfE and configured applications numbered that way", () => {
    expect(nextHandInVersionLabel({ mayor: 0, minor: 3 }, false, false)).toBe('1')
    expect(nextHandInVersionLabel({ mayor: 2, minor: 1 }, true, true)).toBe('3')
  })

  it('shows a handed-in version as 0.x in the new numbering and as the major number otherwise', () => {
    expect(handedInVersionLabel({ mayor: 0, minor: 1 })).toBe('0.1')
    expect(handedInVersionLabel({ mayor: 2, minor: 0 })).toBe('2')
  })
})
