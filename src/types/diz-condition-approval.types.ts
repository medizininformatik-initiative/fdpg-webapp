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

// What a site may change in its answer to the UAC conditions: everything, only its project components and their
// patient numbers, or nothing
export type ConditionReviewMode = 'full' | 'componentsOnly' | 'readonly'
