<template>
  <div
    class="fdpg-card"
    @click="openDetails"
    @keyup.enter="openDetails"
    @keydown.prevent.self.space="focusFirstActionItem($event)"
    @keydown.prevent.esc="focusCard($event)"
    @focus="handleFocus($event)"
  >
    <div class="header" :class="{ warn: dueDate !== undefined && dueDate < 0 }">
      <h5 class="title">
        {{ projectDisplayName(proposal) }}
      </h5>
      <span
        v-if="type === CardType.Draft"
        ref="actionsRef"
        class="actions"
        @keydown.right="focusNextButton($event)"
        @keydown.left="focusPreviousButton($event)"
        @focus="handleFocus($event)"
      >
        <span
          v-if="!isLegacyDife"
          class="action-item"
          role="button"
          data-testid="card__duplicate"
          @click="duplicateProposal"
          @keyup.enter="duplicateProposal"
          @focus="handleFocus($event)"
        >
          <span class="icon fa-regular fa-copy" />
        </span>
        <span
          class="action-item"
          role="button"
          data-testid="card__delete"
          @click="handleDeleteProposalModal"
          @keyup.enter="handleDeleteProposalModal"
          @focus="handleFocus($event)"
        >
          <span class="fa fa-trash" aria-hidden="true" />
        </span>
      </span>
      <span v-else-if="!isRegisteringForm" class="due-date">
        <template v-if="dueDate !== undefined && dueDate >= 0">{{
          $t('dashboard.xDaysLeft', { x: dueDate })
        }}</template>
        <template v-else-if="dueDate !== undefined && dueDate < 0">{{
          $t('dashboard.xDaysOverdue', { x: -dueDate })
        }}</template>
      </span>
    </div>
    <div class="content">
      <!-- FDPG-7: without an abbreviation the title is already the heading. -->
      <p v-if="proposal.projectTitle && proposal.projectAbbreviation && !showLocationVoting" class="description">
        {{ proposal.projectTitle }}
      </p>
      <p class="applicant">
        {{ $t('general.applicant') }}: <span>{{ proposal.ownerName }}</span>
      </p>
      <PanelLockedStatus v-if="showLockedStatus" />
      <template v-else>
        <PanelLocationVote v-if="showLocationVoting && proposal" :proposal="proposal" />
        <PanelLocationStatus v-if="proposal?.locationState && !isRegisteringForm" :proposal="proposal" />
        <PanelResearcherStatus v-if="showResearcherStatus" :proposal="proposal" />
      </template>

      <div class="footer">
        <template v-if="type === CardType.Draft">
          <span class="updated-at">
            {{ $t('dashboard.editedXDaysAgo', { x: editedAgo }) }}
          </span>
        </template>
        <template v-else>
          <span v-if="proposal.submittedAt" class="submitted-at">
            {{ $t('dashboard.applicationSubmittedXDaysAgo', { x: submittedAgo }) }}
          </span>
          <div v-if="notifications" class="information">
            <span
              v-for="(count, notificationType, idx) in notifications"
              :key="'notification_' + idx"
              class="information-item"
            >
              <span class="icon" :class="notificationIcon[notificationType]" aria-hidden="true" />
              <span class="count">{{ count }}</span>
            </span>
          </div>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { projectDisplayName } from '@/utils/project-name.util'
import useCardPanelAccessibility from '@/composables/use-card-panel-accessibility'
import { useAuthStore } from '@/stores/auth/auth.store'
import { type DecisionType, useMessageBoxStore } from '@/stores/messageBox.store'
import { CardType } from '@/types/component.types'
import { Role } from '@/types/oidc.types'
import type { IProposalDetail } from '@/types/proposal.types'
import { FdpgTaskType, ProposalStatus } from '@/types/proposal.types'
import { ProposalType } from '@/types/proposal-type.enum'
import { RouteName } from '@/types/route-name.enum'
import { getDateDiff } from '@/utils/date.util'
import { holdsLegacyDife } from '@/utils/legacy-dife.util'
import { isFinishedBeforeLocationSigned } from '@/utils/project-status-handling/finished-before-signature.util'
import type { PropType } from 'vue'
import { computed, defineAsyncComponent, ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'

const messageBoxStore = useMessageBoxStore()

const PanelLocationVote = defineAsyncComponent(() => import('../PanelLocationVote/PanelLocationVote.vue'))
const PanelLocationStatus = defineAsyncComponent(() => import('../PanelTodoStatus/PanelLocationStatus.vue'))
const PanelResearcherStatus = defineAsyncComponent(() => import('../PanelTodoStatus/PanelResearcherStatus.vue'))
const PanelLockedStatus = defineAsyncComponent(() => import('../PanelTodoStatus/PanelLockedStatus.vue'))

const router = useRouter()
const route = useRoute()

const props = defineProps({
  proposal: {
    type: Object as PropType<IProposalDetail>,
    required: true,
  },
  type: {
    type: String as PropType<CardType>,
    required: true,
  },
  isRegisteringForm: {
    type: Boolean,
    default: false,
  },
})

const emits = defineEmits(['delete', 'duplicate'])

// Legacy DIfE display (PHASE1-RULES decision 2): an old DIfE draft cannot be copied; deleting it stays allowed.
const isLegacyDife = computed(() => holdsLegacyDife(props.proposal))

const submittedAgo = computed(() => Math.abs(getDateDiff(props.proposal.submittedAt, 0)))
const editedAgo = computed(() => Math.abs(getDateDiff(props.proposal.updatedAt, 0)))

// A site that had not signed when FDPG finished the project has no deadline left in it.
const dueDate = computed(() =>
  isFinishedBeforeLocationSigned(props.proposal.status, props.proposal.locationState)
    ? undefined
    : props.proposal.computedDueDate,
)

const authStore = useAuthStore()
const showLocationVoting = computed(() => {
  return props.proposal.status === ProposalStatus.LocationCheck && authStore.hasFdpgLevelPermissions()
})
const showResearcherStatus = computed(() => {
  const isResearcherRole = authStore.singleKnownRole === Role.Researcher
  const isUacOrDizRole = authStore.singleKnownRole === Role.UacMember || authStore.singleKnownRole === Role.DizMember
  const isPublishedPage = route.name === RouteName.Published

  // Researchers always see researcher status, UAC/DIZ only on published page (registering proposals)
  return isResearcherRole || (isUacOrDizRole && isPublishedPage)
})

const showLockedStatus = computed(() => {
  return props.proposal.isLocked
})
const notificationIcon: Record<FdpgTaskType, string> = {
  [FdpgTaskType.Comment]: 'bi bi-chat-right-text',
  [FdpgTaskType.ConditionApproval]: 'bi bi-file-earmark',
  [FdpgTaskType.UacApprovalComplete]: '',
  [FdpgTaskType.DataAmountReached]: '',
  [FdpgTaskType.ContractComplete]: '',
  [FdpgTaskType.DueDateReached]: '',
}
const notifications = computed(() => {
  if (authStore.hasFdpgLevelPermissions()) {
    return props.proposal.openFdpgTasks.reduce(
      (acc, task) => {
        if (task.type === FdpgTaskType.Comment || task.type === FdpgTaskType.ConditionApproval) {
          acc[task.type] = (acc[task.type] ?? 0) + 1
        }
        return acc
      },
      {} as Record<FdpgTaskType, number>,
    )
  } else {
    return undefined
  }
})

const actionsRef = ref()

const openDetails = (e: Event) => {
  if (actionsRef.value?.contains(e.target)) {
    return
  }
  router.push({
    name: RouteName.ProposalDetails,
    params: { id: props.proposal._id },
  })
}

const handleDeleteProposalModal = () => {
  messageBoxStore.setMessageBoxInfo({
    cancelButtonText: 'general.cancel',
    cancelButtonClass: 'el-button--text',
    showCancelButton: true,
    title: 'proposal.deleteProposalModalTitle',
    message: 'proposal.deleteProposalModalDescription',
    confirmButtonText: 'proposal.acceptContractDizModalAction',
    callback: async (decision: DecisionType) => (decision === 'confirm' ? deleteProposal() : undefined),
  })
}

const { handleFocus, focusCard, focusFirstActionItem, focusPreviousButton, focusNextButton } =
  useCardPanelAccessibility()

const duplicateProposal = () => {
  emits('duplicate')
}

const deleteProposal = () => {
  emits('delete')
}
</script>

<style lang="scss" scoped>
@use '@/assets/sass/variable' as *;

.fdpg-card {
  border-radius: 4px;
  padding: 20px 20px 25px;
  background-color: $white;
  box-shadow: 0 0 10px 0 $gray-600;
  cursor: pointer;

  &:hover {
    transition-duration: 0.5s;
    box-shadow: 0 10px 15px $gray-800;

    .header {
      .actions {
        visibility: visible;
      }
    }
  }

  &:focus {
    .header {
      .actions {
        visibility: visible;
        &:focus {
          outline: $blue auto 1px;
          outline-offset: 3px;
        }
      }
    }
  }

  .header {
    display: flex;
    justify-content: space-between;
    position: relative;

    .actions {
      .action-item {
        cursor: pointer;

        &:first-of-type {
          margin-right: 8px;
        }
      }
    }

    &.warn {
      .title {
        background-color: $error;
      }

      .due-date {
        color: $error;
      }
    }

    .title {
      margin: 0;
      color: $white;
      font-size: 12px;
      padding: 0 12px;
      font-weight: 400;
      line-height: 20px;
      border-radius: 5px;
      background-color: $blue;
    }

    .due-date {
      font-size: 14px;
    }
  }

  .content {
    padding-top: 17px;

    .description {
      margin-top: 0;
      margin-bottom: 10px;
      color: $black;
      font-size: 18px;
      font-weight: 600;
      max-height: 5em;
      line-height: 1em;
      overflow: hidden;
    }

    .applicant {
      margin: 0;

      span {
        font-weight: 600;
      }
    }

    .footer {
      padding-top: 9px;
      display: flex;
      justify-content: space-between;
      align-items: center;

      .submitted-at {
        margin: 0;
        font-size: 12px;
        font-weight: 400;
      }

      .updated-at {
        margin: 0;
        font-size: 12px;
        font-weight: 400;
      }

      .information {
        .information-item {
          & ~ .information-item {
            margin-left: 8px;
          }

          .icon {
            font-size: 18px;
          }

          .count {
            font-size: 16px;
            font-weight: 600;
            padding: 0 0.2rem;
          }
        }
      }
    }
  }
}

.fdpg-card-action-popover {
  bottom: -10px;
  font-weight: 600;
  width: unset !important;
  color: $white !important;
  font-size: 12px !important;
  min-width: unset !important;
  padding: 1px 11px !important;
  border-radius: 5px !important;
  background-color: $gray-900 !important;
}
</style>
