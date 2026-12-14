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

// Called by the DIZ page before the step's ✓ or ✗ sends the answer: it settles the step's component auto-save, so
// that the auto-save and the answer never run at the same time (decision D6). true for ✓, false for ✗.
export type SettleBeforeAnswer = (isAccept: boolean) => Promise<void>

// Provided by the DIZ page: the step registers its SettleBeforeAnswer here, and undefined when it closes
export const CONDITION_ANSWER_SETTLE_KEY: InjectionKey<(settle: SettleBeforeAnswer | undefined) => void> =
  Symbol('conditionAnswerSettle')
