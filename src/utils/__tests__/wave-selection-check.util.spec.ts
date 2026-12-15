import { describe, expect, it } from 'vitest'
import { VariableMethod } from '@/types/data-source-config.types'
import { missingWaveSelection, waveAnchorId, wavesWithoutVariables } from '@/utils/wave-selection-check.util'

describe('missingWaveSelection (FDPG-32)', () => {
  const wave = (variables: string[]) => ({ fileId: 'f', wave: '2024', version: '1', variables })

  it('is missing for Method B without a wave, or with a chosen wave without a variable', () => {
    expect(missingWaveSelection({}, VariableMethod.B)).toBe(true)
    expect(missingWaveSelection({ waveSelections: [] }, VariableMethod.B)).toBe(true)
    expect(missingWaveSelection({ waveSelections: [wave(['age']), wave([])] }, VariableMethod.B)).toBe(true)
    expect(missingWaveSelection({ waveSelections: [wave(['age'])] }, VariableMethod.B)).toBe(false)
  })

  it('is never missing for another method, or while the method is not known', () => {
    expect(missingWaveSelection({}, VariableMethod.A)).toBe(false)
    expect(missingWaveSelection({}, VariableMethod.C)).toBe(false)
    expect(missingWaveSelection({}, undefined)).toBe(false)
  })
})

describe('wavesWithoutVariables and waveAnchorId (FDPG-32)', () => {
  it('names the chosen waves without a variable, null for a file without a wave', () => {
    expect(wavesWithoutVariables({})).toEqual([])
    expect(
      wavesWithoutVariables({
        waveSelections: [
          { fileId: 'a', wave: '2024', version: '1', variables: ['age'] },
          { fileId: 'b', wave: '2025', version: '1', variables: [] },
          { fileId: 'c', wave: null, version: '1', variables: [] },
        ],
      }),
    ).toEqual(['2025', null])
  })

  it("gives the id of a wave's list on page 3, or of the part as a whole", () => {
    expect(waveAnchorId('2024')).toBe('wave-variables-2024')
    expect(waveAnchorId(null)).toBe('wave-variables-none')
    expect(waveAnchorId()).toBe('wave-variables')
  })
})
