import { PlatformIdentifier } from '@/types/platform-identifier.enum'
import type { IProposal } from '@/types/proposal.types'

/**
 * Legacy DIfE display (PHASE1-RULES decision 2): an old application to the retired built-in DIfE, mixed MII and
 * DIfE ones included. It opens read-only on the review page, never in the application form (FDPG-26). Old and new
 * DIfE are told apart by the field: the configured DIfE is in `configuredDataSources`, never in `selectedDataSources`.
 */
export const holdsLegacyDife = (proposal?: Pick<IProposal, 'selectedDataSources'> | null): boolean =>
  !!proposal?.selectedDataSources?.includes(PlatformIdentifier.LegacyDife)
