import { isFinishedBeforeLocationSigned } from '../finished-before-signature.util'
import { LocationState, ProposalStatus } from '@/types/proposal.types'

describe('isFinishedBeforeLocationSigned', () => {
  const finishedStatuses = [ProposalStatus.FinishedProject, ProposalStatus.ReadyToArchive, ProposalStatus.Archived]
  const notSignedStates = [
    LocationState.UacApproved,
    LocationState.ResearcherAcceptedContract,
    LocationState.ConditionalApprovalAccepted,
    LocationState.ConditionalApprovalPending,
  ]
  const otherStatuses = Object.values(ProposalStatus).filter((status) => !finishedStatuses.includes(status))
  const otherStates = Object.values(LocationState).filter((state) => !notSignedStates.includes(state))

  test.each(finishedStatuses.flatMap((status) => notSignedStates.map((state) => [status, state] as const)))(
    'is true in %s for %s',
    (status, state) => {
      expect(isFinishedBeforeLocationSigned(status, state)).toBe(true)
    },
  )

  test.each(finishedStatuses.flatMap((status) => otherStates.map((state) => [status, state] as const)))(
    'is false in %s for %s',
    (status, state) => {
      expect(isFinishedBeforeLocationSigned(status, state)).toBe(false)
    },
  )

  test.each(otherStatuses.flatMap((status) => notSignedStates.map((state) => [status, state] as const)))(
    'is false in %s for %s',
    (status, state) => {
      expect(isFinishedBeforeLocationSigned(status, state)).toBe(false)
    },
  )

  it('is false without a status or a location state', () => {
    expect(isFinishedBeforeLocationSigned(undefined, LocationState.UacApproved)).toBe(false)
    expect(isFinishedBeforeLocationSigned(ProposalStatus.FinishedProject, undefined)).toBe(false)
  })
})
