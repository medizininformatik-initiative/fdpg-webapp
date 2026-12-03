<template>
  <PanelTodoStatus :icon-class="status.icon" :style-class="status.styleClass" :message="status.message" />
</template>

<script setup lang="ts">
import type { TranslationSchema } from '@/plugins/i18n'
import type { IProposalDetail } from '@/types/proposal.types'
import { LocationState } from '@/types/proposal.types'
import { isFinishedBeforeLocationSigned } from '@/utils/project-status-handling/finished-before-signature.util'
import type { PropType } from 'vue'
import { computed } from 'vue'
import PanelTodoStatus from './PanelTodoStatus.vue'

const props = defineProps({
  proposal: {
    type: Object as PropType<IProposalDetail>,
    required: true,
  },
})

interface ILocationState {
  message: TranslationSchema
  icon: string
  styleClass: string
}

// Same text as the project page for a site that had not signed when FDPG finished the project.
const finishedBeforeSigning: ILocationState = {
  message: 'projectStatus.LOC_PROJECT_FINISHED_BEFORE_SIGNATURE',
  icon: 'fa-solid fa-ban',
  styleClass: 'pending',
}

const stateMap: Record<LocationState, ILocationState> = {
  [LocationState.IsDizCheck]: {
    message: `locationStatus.${LocationState.IsDizCheck}`,
    icon: 'fa-solid fa-list-check',
    styleClass: 'active',
  },
  [LocationState.DizApproved]: {
    message: `locationStatus.${LocationState.DizApproved}`,
    icon: 'fa-solid fa-list-check',
    styleClass: 'active',
  },
  [LocationState.DizConditionCheck]: {
    message: `locationStatus.${LocationState.IsDizCheck}`,
    icon: 'fa-solid fa-list-check',
    styleClass: 'active',
  },
  [LocationState.UacApproved]: {
    message: `locationStatus.${LocationState.UacApproved}`,
    icon: 'fa-solid fa-hourglass-start',
    styleClass: 'pending',
  },
  [LocationState.SignedContract]: {
    message: `locationStatus.${LocationState.SignedContract}`,
    icon: 'fa-solid fa-hourglass-start',
    styleClass: 'pending',
  },
  [LocationState.SignedContractAndContractingDone]: {
    message: `locationStatus.${LocationState.SignedContractAndContractingDone}`,
    icon: 'fa-solid fa-circle-check',
    styleClass: 'success',
  },
  [LocationState.RequestedButExcluded]: {
    message: `locationStatus.${LocationState.RequestedButExcluded}`,
    icon: 'fa-solid fa-ban',
    styleClass: 'danger',
  },
  [LocationState.NotRequested]: {
    message: `locationStatus.${LocationState.NotRequested}`,
    icon: 'fa-solid fa-ban',
    styleClass: 'pending',
  },
  [LocationState.ConditionalApprovalDeclined]: {
    message: `locationStatus.${LocationState.ConditionalApprovalDeclined}`,
    icon: 'fa-solid fa-ban',
    styleClass: 'danger',
  },
  [LocationState.ResearcherRejectedContract]: {
    message: `locationStatus.${LocationState.ResearcherRejectedContract}`,
    icon: 'fa-solid fa-ban',
    styleClass: 'danger',
  },
  [LocationState.ResearcherAcceptedContract]: {
    message: `locationStatus.${LocationState.ResearcherAcceptedContract}`,
    icon: 'fa-solid fa-file-signature',
    styleClass: 'active',
  },
  [LocationState.ConditionalApprovalAccepted]: {
    message: `locationStatus.${LocationState.ConditionalApprovalAccepted}`,
    icon: 'fa-solid fa-hourglass-start',
    styleClass: 'pending',
  },
  [LocationState.ConditionalApprovalPending]: {
    message: `locationStatus.${LocationState.ConditionalApprovalPending}`,
    icon: 'fa-solid fa-hourglass-start',
    styleClass: 'pending',
  },
}

const status = computed(() =>
  isFinishedBeforeLocationSigned(props.proposal.status, props.proposal.locationState)
    ? finishedBeforeSigning
    : stateMap[props.proposal.locationState],
)
</script>
