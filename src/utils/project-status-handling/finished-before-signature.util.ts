import { LocationState, ProposalStatus } from '@/types/proposal.types'

const FINISHED_STATUSES = [ProposalStatus.FinishedProject, ProposalStatus.ReadyToArchive, ProposalStatus.Archived]

// Location states of a site that was asked to sign the contract but had not signed yet.
const NOT_SIGNED_STATES = [
  LocationState.UacApproved,
  LocationState.ResearcherAcceptedContract,
  LocationState.ConditionalApprovalAccepted,
  LocationState.ConditionalApprovalPending,
]

/**
 * True for a site that had not signed when FDPG finished the project in CONTRACTING.
 * The contract closure excludes such sites when the project moves on to data delivery,
 * so a finished project can show these states only when it was finished in CONTRACTING.
 */
export const isFinishedBeforeLocationSigned = (status?: ProposalStatus, locationState?: LocationState): boolean =>
  !!status && !!locationState && FINISHED_STATUSES.includes(status) && NOT_SIGNED_STATES.includes(locationState)
