import type { TranslationSchema } from '@/plugins/i18n'
import type { IConditionalApproval, IEditAdditionalLocationProposalInformation } from './proposal.types'
import type { ConditionLockReason } from './diz-condition-approval.types'

export interface IProjectTodo {
  date?: string
  title: string
  description: string
  action: (...args: any) => void
  actionLabel?: TranslationSchema
  type: 'comment' | 'decision' | 'info' | 'condition-check' | 'additional-location-information'
  icon?: string
  isDone?: boolean
  testId?: string
  condition?: IConditionalApproval
  additionalInformation?: IEditAdditionalLocationProposalInformation
  readonly: boolean
  additionalData?: { isDraft: boolean }
  conditionMode?: 'full' | 'readonly'
  // The ticked project components and their numbers save themselves (FDPG-48 follow-up, decision D6)
  autoSaveComponents?: boolean
  // Why the answer to the UAC conditions is read-only, when FDPG's acceptance or the signature is the reason; the
  // step then says so and hides ✓ and ✕
  conditionLockReason?: ConditionLockReason
}
