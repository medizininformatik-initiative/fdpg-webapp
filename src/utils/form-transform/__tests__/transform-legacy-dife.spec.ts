import { describe, expect, it } from 'vitest'
import { transformUserProject } from '../transform-user-project.util'
import { DifeTypeOfUse } from '@/types/dife-type-of-use.enum'
import { DifeSelectionOfCasesEntries, type IUserProject } from '@/types/proposal.types'
import type { DeepPartial } from '@/types/deep-partial.type'

const stored = {
  variableSelection: { DIFE: { typeOfUse: Object.values(DifeTypeOfUse)[0], typeOfUseExplanation: 'Why' } },
  selectionOfCases: {
    difeSelectionOfCases: { selectedCases: [Object.values(DifeSelectionOfCasesEntries)[0]], otherExplanation: 'Other' },
  },
  typeOfUse: { difeUsage: [] },
} as unknown as DeepPartial<IUserProject>

describe('the form transform and the old DIfE answers (FDPG-26)', () => {
  it('keeps them for the review page and the print', () => {
    const result = transformUserProject(stored, false)

    expect(result.variableSelection?.DIFE?.typeOfUseExplanation).toBe('Why')
    expect(result.selectionOfCases?.difeSelectionOfCases?.otherExplanation).toBe('Other')
  })

  it('never sends them to the API', () => {
    const result = transformUserProject(stored, true)

    expect(result.variableSelection?.DIFE).toBeUndefined()
    expect(result.selectionOfCases?.difeSelectionOfCases).toBeUndefined()
    expect(result.typeOfUse?.difeUsage).toEqual([])
  })
})
