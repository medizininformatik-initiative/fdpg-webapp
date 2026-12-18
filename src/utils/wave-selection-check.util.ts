import type { IWaveSelection } from '@/types/data-dictionary.types'
import { VariableMethod } from '@/types/data-source-config.types'

/**
 * Whether the variables of a Method B data source are still missing for the hand-in (FDPG-32): no wave chosen, or a
 * chosen wave without a variable. The API refuses such a hand-in with `NO_VARIABLE_CHOSEN`; page 9 lists it first.
 */
export const missingWaveSelection = (
  part: { waveSelections?: IWaveSelection[] },
  variableMethod: VariableMethod | undefined,
): boolean =>
  variableMethod === VariableMethod.B &&
  (!part.waveSelections?.length || part.waveSelections.some((selection) => !selection.variables.length))

/** The chosen waves of a Method B data source that still have no variable; `null` stands for a file without a wave. */
export const wavesWithoutVariables = (part: { waveSelections?: IWaveSelection[] }): (string | null)[] =>
  (part.waveSelections ?? [])
    .filter((selection) => !selection.variables.length)
    .map((selection) => selection.wave ?? null)

/** The id of a wave's list on page 3, which page 9's link scrolls to; the part as a whole for `undefined`. */
export const waveAnchorId = (wave?: string | null): string =>
  wave === undefined ? 'wave-variables' : `wave-variables-${wave ?? 'none'}`
