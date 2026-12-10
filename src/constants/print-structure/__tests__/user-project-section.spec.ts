import { describe, expect, it } from 'vitest'
import { userProjectSection } from '../user-project-section'
import { PlatformIdentifier } from '@/types/platform-identifier.enum'

type Card = { key?: string; shouldHide?: boolean; terms?: { label: string; shouldHide?: boolean }[] }

/** Whether the old DIfE parts show: the two DIfE cards and the DIfE term of "Type of use". */
const legacyDifeShown = (
  assigned: PlatformIdentifier[],
  selected: PlatformIdentifier[] | undefined,
  isConfiguredApplication: boolean,
) => {
  const cards = userProjectSection(assigned, {}, selected, isConfiguredApplication).mapping as unknown as Card[]
  const card = (key: string) => cards.find((item) => item.key === key)!
  const difeTerm = card('typeOfUse').terms!.find((term) => term.label === 'proposal.DIFEtypeOfUse')!
  return {
    variableSelection: !card('variableSelection').shouldHide,
    selectionOfCases: !card('selectionOfCases').shouldHide,
    typeOfUse: !difeTerm.shouldHide,
  }
}

const all = (shown: boolean) => ({ variableSelection: shown, selectionOfCases: shown, typeOfUse: shown })

describe('userProjectSection: the old DIfE parts (FDPG-26)', () => {
  it('shows them on an old DIfE application, mixed ones included', () => {
    expect(legacyDifeShown([], [PlatformIdentifier.LegacyDife], false)).toEqual(all(true))
    expect(legacyDifeShown([], [PlatformIdentifier.Mii, PlatformIdentifier.LegacyDife], false)).toEqual(all(true))
  })

  it('never shows them on an application to the configured DIfE, also to an account that holds DIFE', () => {
    expect(legacyDifeShown([PlatformIdentifier.LegacyDife], [], true)).toEqual(all(false))
  })

  it("keeps today's rule for MII applications", () => {
    expect(legacyDifeShown([PlatformIdentifier.Mii], [PlatformIdentifier.Mii], false)).toEqual(all(false))
    expect(legacyDifeShown([PlatformIdentifier.LegacyDife], [PlatformIdentifier.Mii], false)).toEqual(all(true))
  })
})
