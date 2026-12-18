<template>
  <el-container class="diz-proposal-details-page">
    <DetailTopBar :buttons="topBarButtons"></DetailTopBar>
    <QuickInfo :items="quickInfo"></QuickInfo>
    <ProjectComponents />
    <AppendixInfo></AppendixInfo>
    <ReviewMemberCohortSelection
      v-if="proposalStore.currentProposal?.selectedDataSources?.includes?.(PlatformIdentifier.Mii)"
      v-model="proposalStore.currentProposal.userProject.cohorts.selectedCohorts"
      :enable-edit="false"
      @add-cohort="() => {}"
      @remove-cohort="() => {}"
    />
    <ProjectStatus :proposal-status="status"></ProjectStatus>
    <ProjectTodos :is-disabled="proposalStore.currentProposal?.isLocked" :project-todos="projectTodos"></ProjectTodos>
    <DIZDetailSection editable :project-todos="locationTodos" :is-disabled="proposalStore.currentProposal?.isLocked" />
    <ContractParticipants v-if="showContractingParticipants" />
    <LocationVotePanel v-if="showLocationVotePanel" />
    <ProjectDMSOverview v-if="showDeliverySection" />
    <ProjectPublications v-if="showPublications"></ProjectPublications>

    <ProjectHistory />

    <div class="divider" />
    <FdpgCheckNotes v-if="proposalStore.currentProposal?.fdpgCheckNotes" />
    <MessageCenter :type="CommentType.PROPOSAL_MESSAGE_TO_LOCATION" :possible-locations="possibleLocations" />
  </el-container>

  <SignDialog v-model="isSignDialogOpen" @accept-contract="handleContractSignConfirm" />

  <DeclineDialog
    v-model="isDeclineDialogOpen"
    title="proposal.acceptContractDizDeclineModalTitle"
    description="proposal.acceptContractDizDeclineModalDescription"
    button-text="proposal.acceptContractDizDeclineModalAction"
    @confirm="handleDizDeclineConfirm"
  />

  <DeclineDialog
    v-model="isDeclineContractDialogOpen"
    title="proposal.locationSignDeclineModalTitle"
    description="proposal.locationSignDeclineModalDescription"
    button-text="proposal.rejectRequest"
    @confirm="handleContractDeclineConfirm"
  />
</template>

<script setup lang="ts">
import { projectDisplayName } from '@/utils/project-name.util'
import AppendixInfo from '@/components/AppendixInfo.vue'
import ProjectComponents from '@/components/ProjectComponents.vue'
import DeclineDialog from '@/components/DeclineDialog.vue'
import FdpgCheckNotes from '@/components/FdpgCheckNotes.vue'
import DetailTopBar from '@/components/DetailTopBar.vue'
import MessageCenter from '@/components/MessageCenter.vue'
import ProjectPublications from '@/components/ProjectPublications.vue'
import ProjectStatus from '@/components/ProjectStatus.vue'
import ProjectTodos from '@/components/ProjectTodos.vue'
import ProjectHistory from '@/components/Proposals/Details/ProjectHistory.vue'
import QuickInfo from '@/components/QuickInfo.vue'
import SignDialog from '@/components/SignDialog.vue'
import ContractParticipants from '@/components/ContractParticipants.vue'
import LocationVotePanel from '@/components/LocationVotePanel.vue'
import ProjectDMSOverview from '@/components/DataDelivery/ProjectDMSOverview.vue'
import useNotifications from '@/composables/use-notifications'
import { useLayoutStore } from '@/stores/layout.store'
import { useMessageBoxStore, type DecisionType } from '@/stores/messageBox.store'
import { useProposalStore } from '@/stores/proposal/proposal.store'
import type { IButtonConfig } from '@/types/button-config.interface'
import { CommentType } from '@/types/comment.interface'
import type { DizApprovalDecision } from '@/types/diz-approval.types'
import {
  CONDITION_ANSWER_SENT_KEY,
  CONDITION_ANSWER_SETTLE_KEY,
  type ConditionAnswerHooks,
  type ConditionLockReason,
  type ConditionReviewMode,
} from '@/types/diz-condition-approval.types'
import type { IProjectTodo } from '@/types/project-todo.interface'
import {
  LocationState,
  ProposalStatus,
  type IEditAdditionalLocationProposalInformation,
  type IProjectComponentDataAmount,
} from '@/types/proposal.types'
import { ProposalType } from '@/types/proposal-type.enum'
import type { IQuickInfo } from '@/types/quick-info.interface'
import { RouteName } from '@/types/route-name.enum'
import type { ContractDecision } from '@/types/sign-contract.types'
import { getLastDashboardTitle } from '@/utils/breadcrumbs.util'
import type { UploadFile } from 'element-plus'
import axios from 'axios'
import { BadRequestError } from '@/types/bad-request-error.enum'
import { computed, onMounted, provide, ref, watch, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { PlatformIdentifier } from '@/types/platform-identifier.enum'
import ReviewMemberCohortSelection from '@/pages/Proposals/Casesohort/ReviewMemberCohortSelection.vue'
import DIZDetailSection from '@/components/DIZDetailSection.vue'
import { useLocationStore } from '@/stores/locations/location.store'
import type { ILocation } from '@/types/location.types'
const { t } = useI18n()
const showPublications = ref(false)
const messageBoxStore = useMessageBoxStore()
const { params } = useRoute()
const proposalId = computed(() => params.id as string)
const status = computed(() => proposalStore.currentProposal?.status as ProposalStatus)

const showContractingParticipants = computed(() => {
  return (
    status.value === ProposalStatus.Contracting ||
    status.value === ProposalStatus.ExpectDataDelivery ||
    status.value === ProposalStatus.DataResearch ||
    status.value === ProposalStatus.DataCorrupt ||
    status.value === ProposalStatus.ReadyToArchive ||
    status.value === ProposalStatus.FinishedProject ||
    status.value === ProposalStatus.Archived ||
    status.value === ProposalStatus.Rejected
  )
})
const showLocationVotePanel = computed(() => {
  return status.value === ProposalStatus.LocationCheck || showContractingParticipants.value
})
const locationTodos = computed((): IProjectTodo[] => {
  return [...getCheckContractTodo(true), ...getAdditionalLocationInformationTodo(true)]
})

const currentProposalStatus = [
  ProposalStatus.ExpectDataDelivery,
  ProposalStatus.DataResearch,
  ProposalStatus.DataCorrupt,
  ProposalStatus.FinishedProject,
  ProposalStatus.ReadyToArchive,
]

// Statuses in which a location sees the data delivery section: the same as on the FDPG page.
// The API sends the delivery data to DIZ members only in these statuses.
const DELIVERY_SECTION_STATUSES: readonly ProposalStatus[] = [
  ProposalStatus.ExpectDataDelivery,
  ProposalStatus.DataResearch,
  ProposalStatus.DataCorrupt,
  ProposalStatus.FinishedProject,
  ProposalStatus.ReadyToArchive,
  ProposalStatus.Archived,
]

const showDeliverySection = computed(() => DELIVERY_SECTION_STATUSES.includes(status.value))
const router = useRouter()

const layoutStore = useLayoutStore()
const proposalStore = useProposalStore()
const { showErrorMessage, showSuccessMessage } = useNotifications()
const locationStore = useLocationStore()

const locationMapRef: Ref<Record<string, ILocation>> = ref({})

// True once the answer to the UAC conditions was sent; the step then lets the page go without the unsent-answer
// warning (decision D6)
const isConditionAnswerSent = ref(false)
provide(CONDITION_ANSWER_SENT_KEY, isConditionAnswerSent)
// The step's component auto-save is settled before ✓ or ✗ sends the answer, so the two never run at the same time
let conditionAnswerHooks: ConditionAnswerHooks | undefined
provide(CONDITION_ANSWER_SETTLE_KEY, (hooks) => {
  conditionAnswerHooks = hooks
})

const possibleLocations = computed(() =>
  (proposalStore?.currentProposal?.userProject?.addressees?.desiredLocations ?? [])
    .map((locId) => locationMapRef.value?.[locId])
    .filter((loc) => loc),
)

const openProposal = () => {
  router.push({ name: RouteName.ReviewProposal, params: { id: params.id } })
}

const rejectConditionCheck = async (declineReason: string) => {
  try {
    await proposalStore.setDizConditionApproval(proposalId.value, {
      value: false,
      declineReason,
    })
    isConditionAnswerSent.value = true
    showSuccessMessage(t('general.submitted'))
    await router.push({ name: RouteName.Dashboard })
  } catch (error) {
    showErrorMessage(t('general.failedSubmit'))
  }
}

const hasErrorCode = (error: unknown, code: BadRequestError): boolean =>
  axios.isAxiosError(error) &&
  (error.response?.data?.errors ?? []).some((apiError: { code?: string }) => apiError.code === code)

// Loads the stored state again after an error. A failed reload (for example, the network is down) keeps the screen;
// the error message is already shown.
const reloadAfterError = async () => {
  try {
    await proposalStore.setCurrentProposal(proposalId.value)
  } catch {
    // keep the screen
  }
}

// The same error handling for both routes of the answer: the selection error means the list changed in the
// meantime, 403 means the answer can no longer be changed this way. Both reload the page to the stored state.
const showComponentAnswerError = async (error: unknown) => {
  if (hasErrorCode(error, BadRequestError.ProjectComponentSelectionInvalid)) {
    showErrorMessage(t('proposal.projectComponentsChangedMeanwhile'))
    await reloadAfterError()
  } else if (axios.isAxiosError(error) && error.response?.status === 403) {
    showErrorMessage(t('proposal.componentAnswerNotChangeable'))
    await reloadAfterError()
  } else {
    showErrorMessage(t('general.failedSubmit'))
  }
}

// Returns whether the answer was sent
const acceptConditionCheck = async (
  dataAmount: number,
  conditionReasoning?: string,
  projectComponentDataAmounts?: IProjectComponentDataAmount[],
): Promise<boolean> => {
  try {
    await proposalStore.setDizConditionApproval(proposalId.value, {
      value: true,
      dataAmount,
      conditionReasoning,
      projectComponentDataAmounts: projectComponentDataAmounts ?? [],
    })
  } catch (error) {
    await showComponentAnswerError(error)
    return false
  }
  isConditionAnswerSent.value = true
  showSuccessMessage(t('general.submitted'))
  await router.push({ name: RouteName.Dashboard })
  return true
}

const setDizApproval = async (decision: DizApprovalDecision) => {
  try {
    await proposalStore.setDizApproval(proposalId.value, decision)
    isConditionAnswerSent.value = true
    showSuccessMessage(t('general.submitted'))
    await router.push({ name: RouteName.Dashboard })
  } catch (error) {
    showErrorMessage(t('general.failedSubmit'))
  }
}

const isDeclineDialogOpen = ref(false)

const handleDizDeclineConfirm = async (declineReason: string) => {
  const currentProposal = proposalStore.currentProposal
  const isLocationCheckStatus = currentProposal?.status === ProposalStatus.LocationCheck
  const isConditionCheckStatus = currentProposal?.locationStatus === LocationState.DizConditionCheck

  if (isLocationCheckStatus && isConditionCheckStatus) {
    await rejectConditionCheck(declineReason)
  } else {
    await setDizApproval({ value: false, declineReason })
  }
}
const handleDizApprovalAcceptDialog = async () => {
  messageBoxStore.setMessageBoxInfo({
    cancelButtonText: 'general.cancel',
    cancelButtonClass: 'el-button--text',
    showCancelButton: true,
    title: 'proposal.acceptContractDizModalTitle',
    message: 'proposal.acceptContractDizModalDescription',
    confirmButtonText: 'proposal.acceptContractDizModalAction',
    callback: async (decision: DecisionType) =>
      decision === 'confirm' ? await setDizApproval({ value: true }) : undefined,
  })
}

const handleDizApprovalTodo = async (decision: boolean) => {
  if (decision === true) {
    await handleDizApprovalAcceptDialog()
  } else {
    isDeclineDialogOpen.value = true
  }
}

const isSignDialogOpen = ref(false)
const isDeclineContractDialogOpen = ref(false)

const setContractSign = async (decision: ContractDecision) => {
  try {
    await proposalStore.signContract(proposalId.value, decision)
    showSuccessMessage(t('general.submitted'))
    await router.push({ name: RouteName.Dashboard })
  } catch (error: any) {
    showErrorMessage(t('general.failedSubmit'))
  }
}

const handleContractSignConfirm = async (file: UploadFile) => {
  await setContractSign({ value: true, file: file?.raw as File })
}

const handleContractDeclineConfirm = async (declineReason: string) => {
  await setContractSign({ value: false, declineReason })
}

const handleSignTodo = (decision: boolean) => {
  if (decision === true) {
    isSignDialogOpen.value = true
  } else {
    isDeclineContractDialogOpen.value = true
  }
}

const getSignTodo = (): IProjectTodo[] => {
  const isContractingStatus = proposalStore.currentProposal?.status === ProposalStatus.Contracting

  // If the locationStatus is getting the researcher sign state,
  // it means that the location has not signed yet
  const isAcceptedByResearcher =
    proposalStore.currentProposal?.locationStatus === LocationState.ResearcherAcceptedContract

  if (isContractingStatus && isAcceptedByResearcher) {
    return [
      {
        title: t('proposal.locationSingTodoTitle'),
        description: t('proposal.locationSingTodoDescription'),
        action: (decision: boolean) => handleSignTodo(decision),
        type: 'decision',
        testId: 'todo__button__signContract',
        readonly: false,
      },
    ]
  } else {
    return []
  }
}

const getCheckContractTodo = (afterLocationCheck = false): IProjectTodo[] => {
  const currentProposal = proposalStore.currentProposal
  if (!currentProposal) {
    return []
  }

  // Define statuses that are after LocationCheck
  const afterLocationCheckStatuses = [
    ProposalStatus.Contracting,
    ProposalStatus.ExpectDataDelivery,
    ProposalStatus.DataResearch,
    ProposalStatus.DataCorrupt,
    ProposalStatus.ReadyToArchive,
    ProposalStatus.FinishedProject,
    ProposalStatus.Archived,
    ProposalStatus.Rejected,
  ]

  if (afterLocationCheck) {
    if (!currentProposal.status || !afterLocationCheckStatuses.includes(currentProposal.status)) {
      return []
    }
  } else {
    if (currentProposal.status !== ProposalStatus.LocationCheck) {
      return []
    }
  }

  const hasLocationCheckStats = (status?: LocationState) =>
    status && ![LocationState.IsDizCheck, LocationState.DizApproved].includes(status)
  const hasConditionViewStats = (status?: ProposalStatus) =>
    status &&
    ![ProposalStatus.Draft, ProposalStatus.Rework, ProposalStatus.Rejected, ProposalStatus.FdpgCheck].includes(status)

  const locationCheckEditStats = [
    LocationState.DizConditionCheck,
    LocationState.UacApproved,
    LocationState.ConditionalApprovalPending,
    LocationState.ConditionalApprovalDeclined,
  ]

  const [conditionalApproval] = currentProposal.conditionalApprovals
  const isConditionFdpgAccepted = !!(conditionalApproval?.isAccepted && conditionalApproval?.reviewedAt)

  const isEditable =
    !isConditionFdpgAccepted &&
    currentProposal.locationStatus &&
    locationCheckEditStats.includes(currentProposal.locationStatus)
  const isViewable =
    hasConditionViewStats(currentProposal.status) && hasLocationCheckStats(currentProposal.locationStatus)

  if (isViewable) {
    const [conditionDraft] = currentProposal.locationConditionDraft
    const [uacVote] = currentProposal.uacApprovals

    if (!conditionDraft && !conditionalApproval && !uacVote) {
      return []
    }

    // The API sends a DIZ member only its own location in these lists.
    const isExcluded = (currentProposal.requestedButExcludedLocations ?? []).length > 0
    const hasSigned =
      (currentProposal.signedContracts ?? []).length > 0 ||
      !!conditionalApproval?.isContractSigned ||
      !!uacVote?.isContractSigned
    // Once FDPG has accepted the condition or the location has signed, the answer is read-only (decisions D2, D3)
    const getMode = (): ConditionReviewMode => {
      if (!afterLocationCheck) {
        return isEditable ? 'full' : 'readonly'
      }
      if (currentProposal.status !== ProposalStatus.Contracting || isExcluded) {
        return 'readonly'
      }
      return hasSigned || isConditionFdpgAccepted ? 'readonly' : 'full'
    }
    const mode = getMode()
    // The step names these two reasons for a read-only answer; other read-only states show no reason
    const getLockReason = (): ConditionLockReason | undefined => {
      if (mode !== 'readonly') {
        return undefined
      }
      const isLockableState =
        !isExcluded &&
        currentProposal.status === (afterLocationCheck ? ProposalStatus.Contracting : ProposalStatus.LocationCheck)
      if (!isLockableState) {
        return undefined
      }
      if (hasSigned) {
        return 'signed'
      }
      return isConditionFdpgAccepted ? 'accepted' : undefined
    }
    // A positive answer that FDPG has not declined: its ticks and numbers then save themselves (decision D6)
    const hasPositiveAnswer =
      !!uacVote || !!(conditionalApproval && !(conditionalApproval.reviewedAt && !conditionalApproval.isAccepted))

    return [
      {
        title: t('proposal.reviewUacConditionTitle'),
        description: t('proposal.reviewUacConditionDescription'),
        action: (
          decision: boolean,
          dataAmount?: number,
          updatedConditionReasoning?: string,
          projectComponentDataAmounts?: IProjectComponentDataAmount[],
        ) => handleConditionDecision(decision, dataAmount, updatedConditionReasoning, projectComponentDataAmounts),
        type: 'condition-check',
        testId: 'todo__button__review__uac__condition',
        condition: (conditionalApproval
          ? {
              ...conditionDraft,
              dataAmount: conditionalApproval.dataAmount,
              conditionReasoning: conditionalApproval.conditionReasoning,
              projectComponentIds: conditionalApproval.projectComponentIds,
              projectComponentDataAmounts: conditionalApproval.projectComponentDataAmounts,
            }
          : conditionDraft) ?? {
          conditionReasoning: '',
          dataAmount: uacVote.dataAmount,
          projectComponentIds: uacVote.projectComponentIds,
          projectComponentDataAmounts: uacVote.projectComponentDataAmounts,
        },
        readonly: mode === 'readonly',
        conditionMode: mode,
        autoSaveComponents: mode === 'full' && hasPositiveAnswer,
        conditionLockReason: getLockReason(),
        additionalData: { isDraft: !!conditionDraft },
      },
    ]
  }

  return []
}

const updateAdditionalInformation = async (additionalInformation: IEditAdditionalLocationProposalInformation) => {
  try {
    await proposalStore.updateAdditionalLocationInformation(proposalId.value, additionalInformation)
    showSuccessMessage(t('general.submitted'))
  } catch (error) {
    showErrorMessage(t('general.failedSubmit'))
  }
}

const handleConditionDecision = async (
  decision: boolean,
  dataAmount?: number,
  updatedConditionReasoning?: string,
  projectComponentDataAmounts?: IProjectComponentDataAmount[],
) => {
  const hooks = conditionAnswerHooks
  if (decision !== true) {
    await hooks?.settleBeforeAnswer(false)
    isDeclineDialogOpen.value = true
    return
  }
  // ✓ sends the components as they are once the auto-save has settled, not as they were at the click
  const componentsToSend = (await hooks?.settleBeforeAnswer(true)) ?? projectComponentDataAmounts
  if (!dataAmount) {
    showErrorMessage(t('general.failedSubmit'))
    hooks?.answerFailed()
    return
  }
  const isSent = await acceptConditionCheck(dataAmount, updatedConditionReasoning, componentsToSend)
  if (!isSent) {
    hooks?.answerFailed()
  }
}

const projectDuration = computed(
  () => proposalStore.currentProposal?.userProject.generalProjectInformation.projectDuration,
)
const ownerName = computed(() => proposalStore.currentProposal?.ownerName)

const quickInfo = computed<IQuickInfo[]>(() => [
  {
    icon: 'bi-people-fill',
    label: t('general.applicant'),
    values: [ownerName.value || '-'],
  },
  {
    icon: 'bi-graph-up',
    label: t('proposal.projectDuration'),
    values: [projectDuration.value || '-'],
  },
])

const topBarButtons: IButtonConfig[] = [
  {
    label: 'proposal.exportAttachments',
    testId: 'button__exportAttachments',
    isHidden: !proposalId.value || proposalStore.currentProposal?.uploads?.length === 0,
    action: async () => {
      if (proposalId.value) {
        try {
          await proposalStore.exportAllUploadsAsZip()
        } catch (error: any) {
          showErrorMessage(error.message)
        }
      }
    },
  },
  {
    type: 'primary',
    label: 'proposal.toTheRequest',
    testId: 'button__toProposal',
    action: () => openProposal(),
  },
]

const getApproveTodo = (): IProjectTodo[] => {
  const isLocationCheckStatus = proposalStore.currentProposal?.status === ProposalStatus.LocationCheck
  const isDizCheckStatus = proposalStore.currentProposal?.locationStatus === LocationState.IsDizCheck

  if (isLocationCheckStatus && isDizCheckStatus) {
    return [
      {
        title: t('proposal.acceptContractDizTodoTitle'),
        description: t('proposal.acceptContractDizTodoDescription'),
        action: (decision: boolean) => handleDizApprovalTodo(decision),
        type: 'decision',
        testId: 'todo__button__dizApproval',
        readonly: false,
      },
    ]
  } else {
    return []
  }
}

const getAdditionalLocationInformationTodo = (afterLocationCheck = false): IProjectTodo[] => {
  const proposal = proposalStore.currentProposal
  if (!proposal) {
    return []
  }

  if (proposal.requestedButExcludedLocations.length > 0) {
    return []
  }

  const afterLocationCheckStatuses = [
    ProposalStatus.Contracting,
    ProposalStatus.ExpectDataDelivery,
    ProposalStatus.DataResearch,
    ProposalStatus.DataCorrupt,
    ProposalStatus.ReadyToArchive,
    ProposalStatus.FinishedProject,
    ProposalStatus.Archived,
    ProposalStatus.Rejected,
  ]

  if (afterLocationCheck) {
    if (!proposal.status || !afterLocationCheckStatuses.includes(proposal.status)) {
      return []
    }
  } else {
    if (proposal.status !== ProposalStatus.LocationCheck) {
      return []
    }
  }

  const additionalLocationInformation = proposal.additionalLocationInformation[0] ?? {
    legalBasis: false,
    locationPublicationName: '',
  }

  return [
    {
      title: t('proposal.updateAdditionalLocationInformationTodoTitle'),
      description: t('proposal.updateAdditionalLocationInformationTodoDescription'),
      action: (additionalInformation: IEditAdditionalLocationProposalInformation) =>
        updateAdditionalInformation(additionalInformation),
      type: 'additional-location-information',
      additionalInformation: additionalLocationInformation,
      readonly: afterLocationCheck
        ? proposal.status !== ProposalStatus.Contracting
        : proposal.status !== ProposalStatus.LocationCheck,
    },
  ]
}

const fetchProposal = async () => {
  try {
    const data = await proposalStore.setCurrentProposal(params.id as string)

    showPublications.value =
      (data.status ? currentProposalStatus.includes(data.status) : false) ||
      (data.status === 'ARCHIVED' && data.publications.length > 0)

    const lastDashboard = layoutStore.lastDashboard
    layoutStore.setBreadcrumbs([
      {
        name: lastDashboard,
        displayName: getLastDashboardTitle(lastDashboard),
      },
      {
        name: RouteName.ProposalDetails,
        params: data._id ? { id: data._id } : undefined,
        displayName: projectDisplayName(data),
      },
    ])
  } catch (error) {
    showErrorMessage(t('general.failedToLoadData'))
    await router.push({ name: RouteName.Dashboard })
  }
}

const projectTodos = ref<IProjectTodo[]>([])

watch(
  () => proposalStore.currentProposal,
  () => {
    projectTodos.value = [
      ...getApproveTodo(),
      ...getSignTodo(),
      ...getCheckContractTodo(),
      ...getAdditionalLocationInformationTodo(),
    ]
  },
)

onMounted(async () => {
  await fetchProposal()

  const lm = await locationStore.getLocationLookupMap()
  locationMapRef.value = lm
})
</script>

<style lang="scss">
@use '@/assets/sass/variable' as *;

.diz-proposal-details-page {
  flex-direction: column;

  .section {
    margin-bottom: 32px;

    .section-title {
      margin-bottom: 22px;
    }
  }

  .divider {
    border-top: 1px solid $gray-700;
    margin-top: 27px;
    margin-bottom: 52px;
  }
}
</style>
