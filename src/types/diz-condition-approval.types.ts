import type { InjectionKey, Ref } from 'vue'
import type { IProjectComponentDataAmount } from './proposal.types'

export interface IDizConditionApproval {
  value: true
  dataAmount: Number
  conditionReasoning?: string
  // The ticked project components with their patient numbers; the API derives the ticked ids from it
  projectComponentDataAmounts?: IProjectComponentDataAmount[]
}

export interface IDeclineDizConditionApproval {
  value: false
  declineReason: string
}

export type DizConditionApprovalDecision = IDizConditionApproval | IDeclineDizConditionApproval

// What a site may change in its answer to the UAC conditions: everything, or nothing
export type ConditionReviewMode = 'full' | 'readonly'

// Provided by the DIZ page: true once the answer was sent with the step's ✓ or ✗, so that leaving the page
// afterwards needs no warning about an unsent answer
export const CONDITION_ANSWER_SENT_KEY: InjectionKey<Ref<boolean>> = Symbol('conditionAnswerSent')

// Why the answer is read-only, for the two reasons the step names: FDPG accepted the condition, or the location
// signed the contract (decisions D2, D3)
export type ConditionLockReason = 'accepted' | 'signed'

// What the step offers the DIZ page around the step's ✓ and ✗ buttons (decision D6)
export interface ConditionAnswerHooks {
  // Called before ✓ (true) or ✗ (false) sends the answer: it settles the component auto-save, so that the auto-save
  // and the answer never run at the same time. For ✓ it also stops component changes until answerFailed, and
  // returns the components to send, read after the settle.
  settleBeforeAnswer: (isAccept: boolean) => Promise<IProjectComponentDataAmount[] | undefined>
  // Called when ✓ did not send the answer: the step takes component changes again and saves one that is waiting
  answerFailed: () => void
}

// Provided by the DIZ page: the step registers its hooks here, and undefined when it closes
export const CONDITION_ANSWER_SETTLE_KEY: InjectionKey<(hooks: ConditionAnswerHooks | undefined) => void> =
  Symbol('conditionAnswerSettle')
