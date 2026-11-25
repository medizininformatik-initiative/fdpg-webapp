export interface IDizConditionApproval {
  value: true
  dataAmount: Number
  conditionReasoning?: string
  projectComponentIds?: string[]
}

export interface IDeclineDizConditionApproval {
  value: false
  declineReason: string
}

export type DizConditionApprovalDecision = IDizConditionApproval | IDeclineDizConditionApproval
