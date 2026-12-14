import type { IWaveFileProblem } from '@/types/data-dictionary.types'

/**
 * The text key and the values of one check finding. Two codes have a text per case: the wave-id
 * mismatch reads differently depending on which side carries a wave, and an unknown property on the package
 * or a resource names no variable.
 */
export const waveFileProblemText = (problem: IWaveFileProblem): { key: string; params: Record<string, unknown> } => {
  const params: Record<string, unknown> = { variable: problem.variable ?? '' }
  for (const [name, value] of Object.entries(problem.params ?? {})) {
    params[name] = value !== null && typeof value === 'object' ? JSON.stringify(value) : String(value ?? '')
  }
  let code: string = problem.code
  if (code === 'WAVE_ID_MISMATCH') {
    code = problem.params?.fileHasWave ? 'WAVE_ID_MISMATCH_FILE_HAS_WAVE' : 'WAVE_ID_MISMATCH_FILE_HAS_NONE'
  } else if (code === 'UNKNOWN_PROPERTY' && !problem.variable) {
    code = 'UNKNOWN_PROPERTY_PACKAGE'
  }
  return { key: `dataDictionary.problem_${code}`, params }
}
