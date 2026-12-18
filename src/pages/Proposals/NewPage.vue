<template>
  <el-container class="fdpg-new-proposal-page">
    <LeadHeader
      :title="isRegisteringForm ? 'registeringForm.usageRegisterationForm' : 'proposal.mIIUsageApplicationForm'"
    />
    <div class="lead align-right">
      <div>
        <el-button
          v-if="!proposalStore.currentProposal || !isReviewMode"
          @click="handleSaveDraft"
          data-test-id="saveDraft"
          type="primary"
          size="large"
          link
        >
          <img src="@/assets/img/proposal/save.svg" alt="save btn" />
        </el-button>
        <el-button type="primary" link @click="toggleShoppingList" data-test-id="shoppingList">
          <el-badge :value="chosenDataSourceCount" class="item">
            <i class="fa-solid fa-rectangle-list"></i>
          </el-badge>
        </el-button>
      </div>
    </div>

    <div class="form-container">
      <!-- FDPG-7: a configured form's rules change when its version is loaded; that alone must not turn fields red. -->
      <el-form
        v-if="proposalForm"
        ref="formRef"
        :model="proposalForm"
        :rules="rules"
        :validate-on-rule-change="!isConfiguredApplication"
        @validate="onValidate"
      >
        <div v-show="activeStep === CreatPrposalSteps.DataSources" :data-step="CreatPrposalSteps.DataSources">
          <div class="form-group">
            <el-row>
              <!-- FDPG-7: a configured data source may switch the abbreviation off; for it, it is never required. -->
              <el-col v-if="isBasicFieldAsked('projectAbbreviation')" :sm="18" :md="12" :lg="6">
                <FdpgFormItem prop="projectAbbreviation">
                  <FdpgLabel
                    :required="!isConfiguredApplication"
                    info="proposal.projectAbbreviationInfo"
                    html-for="proposal.projectAbbreviation"
                  />
                  <FdpgInput
                    v-model="proposalForm.projectAbbreviation"
                    data-test-id="proposalForm.projectAbbreviation"
                    placeholder="proposal.egWestStorm"
                    :disabled="isReviewMode"
                  >
                    <template #suffix>
                      <el-icon
                        v-if="projectAbbreviationValidationStatus === AsyncValidationState.Validating"
                        class="is-loading fdpg-validation-icon fdpg-validation-icon--loading"
                        data-test-id="proposalForm.projectAbbreviation.validating"
                      >
                        <Loading />
                      </el-icon>
                      <el-icon
                        v-else-if="projectAbbreviationValidationStatus === AsyncValidationState.Success"
                        class="fdpg-validation-icon fdpg-validation-icon--success"
                        data-test-id="proposalForm.projectAbbreviation.success"
                      >
                        <CircleCheck />
                      </el-icon>
                      <el-icon
                        v-else-if="projectAbbreviationValidationStatus === AsyncValidationState.Error"
                        class="fdpg-validation-icon fdpg-validation-icon--error"
                        data-test-id="proposalForm.projectAbbreviation.error"
                      >
                        <CircleClose />
                      </el-icon>
                    </template>
                  </FdpgInput>
                  <span
                    v-if="projectAbbreviationValidationStatus === AsyncValidationState.Validating"
                    class="fdpg-validation-hint"
                    data-test-id="proposalForm.projectAbbreviation.validatingHint"
                  >
                    {{ $t('proposal.checkingProjectAbbreviation') }}
                  </span>
                </FdpgFormItem>
              </el-col>
              <el-col :sm="24">
                <DataSourceSelection
                  v-model="proposalForm.selectedDataSources"
                  v-model:configured="proposalForm.configuredDataSources"
                  :proposal-id="proposalForm._id"
                  :read-only="isReviewMode || !isProposalEditable()"
                ></DataSourceSelection>
              </el-col>
            </el-row>
          </div>
        </div>

        <div v-show="activeStep === CreatPrposalSteps.Variables" :data-step="CreatPrposalSteps.Variables">
          <FdpgLabel html-for="proposal.MII" v-if="isMIISelected && !isRegisteringForm" size="large"></FdpgLabel>

          <RequestedData
            v-model="proposalForm.requestedData"
            :review-mode="isReviewMode"
            v-if="isMIISelected && !isRegisteringForm"
          />

          <RegisterVariableSelection
            v-model="proposalForm.registerInfo!"
            :review-mode="isReviewMode"
            v-if="isRegisteringForm"
          />

          <MiiVariableSelection v-if="isMIISelected && !isRegisteringForm" />

          <!-- FDPG-32: a Method B data source's list of waves and variables is in its own part (ConfiguredStepPart). -->

          <TaskViewer :object-id="proposalForm.userProject?.variableSelection?._id" />

          <ProjectAddresses
            v-if="isMIISelected && !isRegisteringForm"
            v-model="proposalForm.userProject.addressees"
            :review-mode="isReviewMode"
            :isRegisteringForm="false"
            :all-locations="allLocations"
            :selected-data-sources="proposalForm.selectedDataSources"
          />

          <!-- For registering forms, locations are stored in registerInfo.locations -->
          <RegisterProjectLocations
            v-if="isRegisteringForm"
            v-model="proposalForm.registerInfo!"
            :review-mode="isReviewMode"
            :all-locations="allLocations"
          />

          <FdpgFormItem class="form-label-mb-3" v-if="isMIISelected || isRegisteringForm">
            <FdpgLabel html-for="proposal.typeOfUse" size="medium" />

            <el-checkbox-group
              v-model="proposalForm.userProject.typeOfUse.usage"
              data-testId="typeOfUseForm.usage"
              :disabled="isReviewMode"
            >
              <FdpgCheckbox
                value="BIOSAMPLE"
                label="proposal.typeOfUse_BIOSAMPLE"
                info="proposal.typeOfUse_BIOSAMPLE_Info"
              />
            </el-checkbox-group>
          </FdpgFormItem>

          <InformationOnBioSample
            v-if="hasBiosamples && (isMIISelected || isRegisteringForm)"
            v-model="proposalForm.userProject.informationOnRequestedBioSamples"
            :review-mode="isReviewMode"
            :form-ref="formRef"
            :is-registering-form="isRegisteringForm"
          />
        </div>

        <div
          v-show="activeStep === CreatPrposalSteps.Casesohort"
          v-if="!isRegisteringForm"
          :data-step="CreatPrposalSteps.Casesohort"
        >
          <MiiCohortSelection
            v-if="isMIISelected"
            v-model="proposalForm.userProject.cohorts"
            :review-mode="isReviewMode"
            :form-ref="formRef"
            :uploads="proposalForm.uploads"
            :requestedDataForm="proposalForm.requestedData"
            @update:requestedDataForm="
              (value) => {
                if (proposalForm) {
                  proposalForm.requestedData = value
                }
              }
            "
          />

          <TaskViewer :object-id="proposalForm.userProject?.selectionOfCases?._id" />
        </div>

        <div v-show="activeStep === CreatPrposalSteps.DataUsage" :data-step="CreatPrposalSteps.DataUsage">
          <TypeOfUse
            v-model="proposalForm.userProject.typeOfUse"
            :review-mode="isReviewMode"
            :form-ref="formRef"
            :platform="platform"
            :is-registering-form="isRegisteringForm"
          />
          <ProjectRecontact
            v-model="proposalForm.userProject.resourceAndRecontact"
            :review-mode="isReviewMode"
            v-if="isMIISelected && !isRegisteringForm"
          />

          <TargetFormat
            v-if="isMIISelected && !isRegisteringForm"
            :platform="platform"
            v-model="proposalForm.userProject.typeOfUse"
            :review-mode="isReviewMode"
            :form-ref="formRef"
          />
        </div>

        <div v-show="activeStep === CreatPrposalSteps.ProjectDetails" :data-step="CreatPrposalSteps.ProjectDetails">
          <FdpgLabel html-for="proposal.informationAboutTheUserProject" size="large" />
          <UserProjectInformation
            v-model="proposalForm.userProject"
            v-model:register-info="proposalForm.registerInfo"
            :form-ref="formRef"
            :file-list="fileList"
            :review-mode="isReviewMode"
            :platform="platform"
            :is-registering-form="isRegisteringForm"
            :proposal-id="proposalId"
            :basic-fields="configuredBasicFields"
          />
        </div>

        <div
          v-show="activeStep === CreatPrposalSteps.ProjectParticipants"
          :data-step="CreatPrposalSteps.ProjectParticipants"
        >
          <FdpgLabel size="large" html-for="proposal.applicant" v-if="!isRegisteringForm" />
          <ProjectApplicant
            v-model="proposalForm.applicant"
            :form-ref="formRef"
            :review-mode="isReviewMode"
            v-if="!isRegisteringForm"
          />

          <!-- FDPG-7: a configured data source may switch the responsible person off; for it, it is never required. -->
          <template v-if="isBasicFieldAsked('projectResponsible')">
            <FdpgLabel
              :required="!isConfiguredApplication"
              size="large"
              html-for="proposal.projectResponsible"
              info="proposal.projectResponsibleInfo"
            />
            <ProjectResponsibility
              v-model="proposalForm.projectResponsible"
              :form-ref="formRef"
              :review-mode="isReviewMode"
              :is-registering-form="isRegisteringForm"
              :locations="allLocations"
              :optional="isConfiguredApplication"
            />
          </template>
          <ProjectUser
            v-model="proposalForm.projectUser"
            :form-ref="formRef"
            :review-mode="isReviewMode"
            v-if="!isRegisteringForm"
          />

          <FdpgLabel
            info="proposal.participatingScientistsInfo"
            size="large"
            html-for="proposal.participatingScientists"
          />
          <ParticipatingScientists
            v-model="proposalForm.participants"
            :form-ref="formRef"
            :review-mode="isReviewMode"
            :is-registering-form="isRegisteringForm"
            :locations="allLocations"
          />
        </div>

        <div v-show="activeStep === CreatPrposalSteps.ResearchProject" :data-step="CreatPrposalSteps.ResearchProject">
          <ProjectDetails
            v-model="proposalForm.userProject.projectDetails"
            :requestedData="proposalForm.requestedData"
            :review-mode="isReviewMode"
            :form-ref="formRef"
            :proposalId="proposalId"
            :platform="platform"
            :is-registering-form="isRegisteringForm"
          />
          <EthicVote
            v-model="proposalForm.userProject.ethicVote"
            :review-mode="isReviewMode"
            :form-ref="formRef"
            v-if="isMIISelected && !isRegisteringForm"
          />
          <template v-if="!isRegisteringForm">
            <FdpgLabel html-for="" size="large">{{
              t('proposal.attachmentsOptional') + (uploadsForType.length ? `(${uploadsForType.length})` : '')
            }}</FdpgLabel>
            <p class="desc">
              {{
                proposalId
                  ? t('proposal.pleaseUploadAdditionalAttachmentsHere')
                  : t('proposal.attachmentsOnlyAfterSavingHint')
              }}
            </p>

            <FdpgUpload
              v-if="proposalId"
              data-test-id="general-appendix__upload"
              :accept="SupportedMimetype"
              :file-list="uploadsForType"
              :is-loading="isAppendixLoading"
              :is-disabled="isReviewMode"
              :proposal-id="proposalId"
              @change="handleUploadFile"
              @remove="handleRemoveFile"
            >
              <el-button
                class="upload-button"
                link
                :disabled="isAppendixLoading || isReviewMode"
                data-test-id="general-appendix__upload__button"
              >
                {{ t('proposal.chooseAFile') }}
                <template #icon>
                  <el-icon class="bi-paperclip"></el-icon>
                </template>
              </el-button>
            </FdpgUpload>
          </template>
        </div>
        <!-- FDPG-6: page 2 (only while a guide is released or a chosen data source has notes) and page 9. Never shown
             for MII or DIfE. -->
        <template v-if="isConfiguredApplication">
          <div
            v-if="layoutStore.hasReleasedGuide"
            v-show="activeStep === CreatPrposalSteps.Guide"
            :data-step="CreatPrposalSteps.Guide"
          >
            <GuidePage
              :guide="currentGuide"
              :data-sources="dataSourceGuideTexts"
              :opened-keys="openedNoteKeys"
              :active="activeStep === CreatPrposalSteps.Guide"
              @opened="markNotesOpened"
            />
          </div>
          <div v-show="activeStep === CreatPrposalSteps.FinalCheck" :data-step="CreatPrposalSteps.FinalCheck">
            <FinalCheckPage
              v-model:confirmed-statement-ids="confirmedStatementIds"
              :guide="currentGuide"
              :parts="finalCheckParts"
              :steps="configuredPartSteps"
              :next-version="nextVersionLabel"
              :data-sources="dataSourceGuideTexts"
              :disabled="isReviewMode || !isProposalEditable()"
              :confirmation="proposalForm.finalCheckConfirmations?.at(-1)"
              :can-download="!!proposalId"
              :is-download-loading="isDownloadLoading"
              @go-to-answer="goToAnswer"
              @export-pdf="handleExportProposalPdfClick"
            />
          </div>
        </template>
        <!-- Phase 1: the configured data source's part of each page. Never shown for MII or DIfE. -->
        <template v-if="isConfiguredApplication">
          <ConfiguredStepPart
            v-for="step in configuredPartSteps"
            v-show="activeStep === step"
            :key="step"
            v-model="proposalForm"
            :step="step"
            :review-mode="isReviewMode || !isProposalEditable()"
            :show-missing="configuredCheck.wasChecked(step)"
          />
        </template>
        <!-- FDPG-26: the data holders asked, per configured data source with several; MII keeps its locations. -->
        <ConfiguredDataHolders
          v-if="isConfiguredApplication"
          v-show="activeStep === CreatPrposalSteps.Variables"
          v-model="proposalForm.configuredDataSources"
          :read-only="isReviewMode || !isProposalEditable()"
        />
        <!-- FDPG-27: today's drawer lists MII only; a configured data source shows in "Your selection" on page 1. -->
        <ShoppingList v-model="proposalForm.selectedDataSources" />
      </el-form>
    </div>

    <el-row class="action-wrapper">
      <el-col :span="12">
        <el-button type="primary" plain data-test-id="prevStep" @click="prevStep">{{
          t('proposal.prevStep')
        }}</el-button>
      </el-col>
      <el-col :span="12" class="text-right">
        <el-button
          type="primary"
          data-test-id="nextStep"
          @click="nextStep"
          :disabled="!chosenDataSourceCount || !proposalId"
          v-if="activeStep !== lastStep"
          >{{ t('proposal.nextStep') }}</el-button
        >
        <!-- FDPG-6: a configured application is handed in on page 9, without today's terms dialog. -->
        <template v-else-if="isConfiguredApplication">
          <template v-if="!proposalStore.currentProposal || !isReviewMode">
            <span v-if="handInReason" class="submit-why" data-testid="final-check-why">{{ handInReason }}</span>
            <el-button
              type="primary"
              data-test-id="handleSubmit"
              :disabled="!canHandInConfigured"
              :loading="isHandingIn"
              @click="handInConfiguredApplication"
              >{{ t('proposal.submitApplication') }}</el-button
            >
          </template>
        </template>
        <el-button
          type="primary"
          data-test-id="handleSubmit"
          @click="handleSubmit"
          v-else-if="!proposalStore.currentProposal || !isReviewMode"
          >{{ isRegisteringForm ? t('registeringForm.sendForm') : t('proposal.submitApplication') }}</el-button
        >
      </el-col>
    </el-row>
  </el-container>

  <SubmissionDialog
    v-model="isSubmissionDialogOpen"
    @confirm="handleTermsConfirm"
    :isValidToSubmit="isValidToSubmit"
    :platform="platform"
    @saveDraft="handleSaveDraft"
    @exportPdf="handleExportProposalPdfClick"
  ></SubmissionDialog>
</template>

<script setup lang="ts">
import FdpgFormItem from '@/components/FdpgFormItem.vue'
import FdpgInput from '@/components/FdpgInput.vue'
import FdpgLabel from '@/components/FdpgLabel.vue'
import FdpgUpload from '@/components/FdpgUpload.vue'
import useNotifications from '@/composables/use-notifications'
import useUpload from '@/composables/use-upload'
import ParticipatingScientists from '@/pages/Proposals/ParticipatingScientists/ParticipatingScientists.vue'
import RequestedData from '@/pages/Proposals/RequestedData.vue'
import UserProjectInformation from '@/pages/Proposals/UserProjectInformation/UserProjectInformation.vue'
import { useAuthStore } from '@/stores/auth/auth.store'
import { useCommentStore } from '@/stores/comment/comment.store'
import { useLayoutStore } from '@/stores/layout.store'
import { useProposalStore } from '@/stores/proposal/proposal.store'
import { Role } from '@/types/oidc.types'
import { AsyncValidationState } from '@/types/component.types'
import { PlatformIdentifier } from '@/types/platform-identifier.enum'
import type { IProposal, IUserProject } from '@/types/proposal.types'
import { ProposalStatus, ProposalTypeOfUse } from '@/types/proposal.types'
import { ProposalType } from '@/types/proposal-type.enum'
import { RouteName } from '@/types/route-name.enum'
import { holdsLegacyDife } from '@/utils/legacy-dife.util'
import { DirectUpload } from '@/types/upload.types'
import { getLastDashboardTitle } from '@/utils/breadcrumbs.util'
import { transformForm } from '@/utils/form-transform'
import { projectDisplayName } from '@/utils/project-name.util'
import * as ProposalPermissions from '@/utils/proposal-permissions.util'
import {
  maxLengthValidationFunc,
  numberValidationFunc,
  projectAbbreviationValidationFunc,
  quietRules,
  requiredValidationFunc,
  specialCharactersValidationFunc,
  urlValidationFunc,
} from '@/validations'
import type { ValidateFieldsError, RuleItem } from 'async-validator'
import axios from 'axios'
import { ElButton, ElCol, ElForm, type FormInstance, type FormItemProp, type FormItemRule } from 'element-plus'
import { CircleCheck, CircleClose, Loading } from '@element-plus/icons-vue'
import type { PropType, Ref } from 'vue'
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

// Type definition for form field
interface FormField {
  prop?: FormItemProp
  rules?: FormItemRule | FormItemRule[]
  validateState?: 'success' | 'error' | 'validating' | ''
  validateMessage?: string
  /** The form item's element; page 9 reads the question from it (FDPG-6). */
  $el?: HTMLElement
}
import ProjectApplicant from './ProjectApplicant.vue'
import ProjectResponsibility from './ProjectResponsibility.vue'
import ProjectUser from './ParticipatingScientists/ProjectUser.vue'
import ESupportedMimetype from '@/types/supported-mimetype.enum'
import { CommentType, type ICommentDetail } from '@/types/comment.interface'
import { CreatPrposalSteps } from '@/types/create-proposal-steps.enum'
import TypeOfUse from './DataUsage/TypeOfUse.vue'
import ProjectDetails from './ResearchProject/ProjectDetails.vue'
import EthicVote from './ResearchProject/EthicVote.vue'
import ProjectAddresses from './Variables/ProjectAddresses.vue'
import RegisterProjectLocations from './Variables/RegisterProjectLocations.vue'
import InformationOnBioSample from './Variables/InformationOnBioSample/InformationOnBioSample.vue'
import DataSourceSelection from './DataSources/DataSourceSelection.vue'
import ShoppingList from './DataSources/ShoppingList.vue'
import ConfiguredDataHolders from './Variables/ConfiguredDataHolders.vue'
import TargetFormat from './DataUsage/TargetFormat.vue'
import ProjectRecontact from './DataUsage/ProjectRecontact.vue'
import SubmissionDialog from '@/components/SubmissionDialog.vue'
import TaskViewer from '@/components/TaskViewer/TaskViewer.vue'
import useDraftDownload from '@/composables/use-draft-download'

import MiiCohortSelection from './Casesohort/MiiCohortSelection.vue'
import MiiVariableSelection from './Variables/MiiVariableSelection.vue'
import RegisterVariableSelection from './Variables/RegisterVariableSelection.vue'
import { debounce } from 'lodash-es'

import LeadHeader from '@/components/Shared/LeadHeader.vue'
import ConfiguredStepPart from '@/components/configured-form/ConfiguredStepPart.vue'
import type { IWaveSelection } from '@/types/data-dictionary.types'
import { missingWaveSelection, waveAnchorId, wavesWithoutVariables } from '@/utils/wave-selection-check.util'
import GuidePage from '@/components/guide/GuidePage.vue'
import FinalCheckPage from '@/components/guide/FinalCheckPage.vue'
import { GuideService } from '@/services/guide/guide.service'
import type {
  IDataSourceGuideTexts,
  IFinalCheckHandIn,
  IFinalCheckMissingAnswer,
  IFinalCheckPart,
  IFinalCheckStatement,
  IGuideVersion,
} from '@/types/guide.types'
import { useConfiguredFormCheck } from '@/composables/use-configured-form-check'
import { canHandIn, getFinalCheckBlockers } from '@/utils/final-check.util'
import { nextHandInVersionLabel } from '@/utils/hand-in-version.util'
import { loadReleasedForm } from '@/components/configured-form/released-forms'
import { localizedText } from '@/utils/localized-text.util'
import { visibleLabelText } from '@/utils/final-check.util'
import { useOfferedDataSourcesStore } from '@/stores/offered-data-sources/offered-data-sources.store'
import { httpStatus } from '@/utils/data-source-key.util'
import type { DeepPartial } from '@/types/deep-partial.type'
import { ElMessageBox } from 'element-plus'
import type { ILocation } from '@/types/location.types'
import { useLocationStore } from '@/stores/locations/location.store'
// Map each step to its corresponding form fields
const stepFieldsMap: Record<number, string[]> = {
  [CreatPrposalSteps.DataSources]: ['projectAbbreviation'],
  [CreatPrposalSteps.Variables]: [
    'requestedData.dataInfo',
    'userProject.informationOnRequestedBioSamples.laboratoryResources',
    'userProject.informationOnRequestedBioSamples.biosamples',
    'registerInfo.diagnoses',
    'registerInfo.procedures',
    'registerInfo.locations',
  ],
  [CreatPrposalSteps.Casesohort]: ['userProject.cohorts', 'requestedData.patientInfo'],
  [CreatPrposalSteps.DataUsage]: [
    'userProject.typeOfUse.usage',
    'userProject.typeOfUse.dataPrivacyExtra',
    'userProject.resourceAndRecontact',
    'userProject.typeOfUse.PseudonymizationInfo',
  ],
  [CreatPrposalSteps.ProjectDetails]: [
    'userProject.generalProjectInformation.projectTitle',
    'userProject.generalProjectInformation.desiredStartTime',
    'userProject.generalProjectInformation.desiredStartTimeType',
    'userProject.generalProjectInformation.projectDuration',
    'userProject.generalProjectInformation.projectFunding',
    'userProject.generalProjectInformation.fundingReferenceNumber',
    'userProject.plannedPublication.publications',
    'registerInfo.projectUrl',
    'registerInfo.projectCategory',
    'registerInfo.legalBasis',
    'registerInfo.startTime',
    'userProject.generalProjectInformation.keywords',
  ],
  [CreatPrposalSteps.ProjectParticipants]: ['applicant', 'projectResponsible', 'projectUser', 'participants'],

  [CreatPrposalSteps.ResearchProject]: [
    'userProject.projectDetails.simpleProjectDescription',
    'userProject.projectDetails.department',
    'userProject.projectDetails.scientificBackground',
    'userProject.projectDetails.hypothesisAndQuestionProjectGoals',
    'userProject.projectDetails.materialAndMethods',
    'userProject.projectDetails.executiveSummaryUac',
    'userProject.ethicVote.ethicsCommittee',
    'userProject.ethicVote.ethicsVoteNumber',
    'userProject.ethicVote.voteFromDate',
    'userProject.ethicVote.ethicVoteUploads',
    'requestedData.desiredControlDataAmount',
    'requestedData.desiredDataAmount',
  ],
}

defineProps({
  userRole: {
    type: String as PropType<Role>,
    required: true,
  },
})

// Currently only one platform supported

const { t, locale } = useI18n()

const locationStore = useLocationStore()

const layoutStore = useLayoutStore()
const commentStore = useCommentStore()
const router = useRouter()
const { params, query } = useRoute()

const proposalForm = ref<IProposal>()
/** FDPG-7: the check of a configured data source's part. Finds nothing for MII and DIfE. */
const configuredCheck = useConfiguredFormCheck(proposalForm)
/** The basic fields as the configured data source set them; undefined for MII and DIfE, which keep today's. */
const configuredBasicFields = computed(() =>
  isConfiguredApplication.value
    ? { isAsked: configuredCheck.isBasicFieldAsked, isRequired: configuredCheck.isBasicFieldRequired }
    : undefined,
)
/** Whether the application asks a basic field: always for MII and DIfE, as the configured data source set it otherwise. */
const isBasicFieldAsked = (key: string) => configuredBasicFields.value?.isAsked(key) ?? true
/** Today's "Required", or the configured data source's choice (W-4 decision 3). */
const isBasicFieldRequired = (key: string, today: boolean) =>
  configuredBasicFields.value ? configuredBasicFields.value.isRequired(key) : today
const requiredIf = (isRequired: boolean, type: Parameters<typeof requiredValidationFunc>[0]) =>
  isRequired ? [requiredValidationFunc(type)] : []
const platform = computed(() => {
  return proposalForm.value?.selectedDataSources ?? [PlatformIdentifier.Mii]
})

const proposalId = computed(() => proposalForm.value?._id as string)
const ethicVoteUploads = computed(() =>
  proposalForm.value?.uploads?.filter((upload) => upload.type === DirectUpload.EthicVote),
)
const SupportedMimetype = computed(() => {
  return Object.values(ESupportedMimetype).join(',')
})
const proposalStore = useProposalStore()

const formRef = ref<FormInstance>()

const fileList = ref([])

const bypassDebounce = ref(false)
const projectAbbreviationValidationStatus = ref<AsyncValidationState>(AsyncValidationState.Idle)
const isAutoSaving = ref(false)
const hasFormChanged = ref(false)
const isBiosampleToggleInProgress = ref(false)

const isValidToSubmit = ref<boolean>(false)
const allFieldsValid = ref<boolean>(false)
const isSubmissionDialogOpen = ref(false)

const allLocations: Ref<ILocation[]> = ref([])

const activeStep = computed(() => {
  return layoutStore.activeStep
})
const isRegisteringForm = computed(() => {
  if (
    router.currentRoute.value.name === RouteName.RegisterNewProject ||
    router.currentRoute.value.name === RouteName.EditRegisteredProject
  ) {
    return true
  }
  return proposalForm.value?.type === ProposalType.RegisteringForm
})

// Sync registration form state with layout store
watch(
  isRegisteringForm,
  (newValue) => {
    nextTick(() => {
      layoutStore.setIsRegisteringForm(newValue)
    })
  },
  { immediate: true },
)

const { showErrorMessage, showSuccessMessage } = useNotifications()
const { downloadFile, isDownloadLoading } = useDraftDownload(proposalId, showErrorMessage)

const { uploadsForType, handleUploadFile, handleRemoveFile, isAppendixLoading } = useUpload(
  proposalId,
  [DirectUpload.GeneralAppendix],
  showErrorMessage,
)
const wizardRules = computed(() => ({
  projectAbbreviation: [
    // FDPG-7: never required for a configured data source; when typed in, it is checked as today.
    ...requiredIf(!isConfiguredApplication.value, 'string'),
    specialCharactersValidationFunc(),
    projectAbbreviationValidationFunc(proposalId, bypassDebounce, projectAbbreviationValidationStatus, (message) =>
      showErrorMessage(message),
    ),
    maxLengthValidationFunc(25),
  ],
  participants: [
    /** Handled in component */
  ],
  projectUser: {
    projectUserType: [requiredValidationFunc('string')],
  },
  userProject: {
    generalProjectInformation: {
      projectTitle: [requiredValidationFunc('string'), maxLengthValidationFunc(10000)],
      desiredStartTime: [
        {
          validator: (_rule: RuleItem, value: string | undefined, callback: (error?: Error) => void) => {
            const isLater = proposalForm.value?.userProject.generalProjectInformation.desiredStartTimeType === 'later'
            if (isLater) {
              if (!value) {
                callback(new Error(t('general.requiredField')))
              } else {
                // Check if date is in the past
                const selectedDate = new Date(value)
                const today = new Date()
                today.setHours(0, 0, 0, 0)
                if (selectedDate < today) {
                  callback(new Error(t('general.startDateInPast')))
                } else {
                  callback()
                }
              }
            } else {
              callback()
            }
          },
          trigger: ['blur', 'change'],
        },
      ],
      projectDuration: [...requiredIf(isBasicFieldRequired('projectDuration', true), 'number'), numberValidationFunc()],
      projectFunding: [
        ...requiredIf(isBasicFieldRequired('projectFunding', true), 'string'),
        maxLengthValidationFunc(10000),
      ],
      fundingReferenceNumber: [
        ...requiredIf(isBasicFieldRequired('fundingReferenceNumber', false), 'string'),
        maxLengthValidationFunc(100),
      ],
      desiredStartTimeType: requiredIf(isBasicFieldRequired('desiredStartTime', true), 'string'),
      keywords: requiredIf(isBasicFieldRequired('keywords', isRegisteringForm.value), 'array'),
    },
    feasibility: {
      details: [maxLengthValidationFunc(10000)],
    },
    projectDetails: {
      simpleProjectDescription: [requiredValidationFunc('string'), maxLengthValidationFunc(10000)],
      department: requiredValidationFunc('array'),
      scientificBackground: [requiredValidationFunc('string'), maxLengthValidationFunc(10000)],
      hypothesisAndQuestionProjectGoals: [requiredValidationFunc('string'), maxLengthValidationFunc(10000)],
      materialAndMethods: [requiredValidationFunc('string'), maxLengthValidationFunc(10000)],
      executiveSummaryUac: [requiredValidationFunc('string'), maxLengthValidationFunc(3000)],
      literature: isRegisteringForm.value ? [maxLengthValidationFunc(10000)] : [],
    },
    ethicVote: {
      ethicsCommittee: [requiredValidationFunc('string'), maxLengthValidationFunc(10000)],
      ethicsVoteNumber: [requiredValidationFunc('string'), maxLengthValidationFunc(100)],
      voteFromDate: requiredValidationFunc(),
    },
    resourceAndRecontact: {
      hasEnoughResources: null,
      isRecontactingIntended: null,
    },
    propertyRights: {
      options: [maxLengthValidationFunc(10000)],
    },
    plannedPublication: {
      noPublicationPlanned: null,
      publications: [
        /** Handled in component */
      ],
    },
    addressees: {
      desiredLocations: requiredValidationFunc(),
    },
    typeOfUse: {
      usage: requiredValidationFunc('array'),
      dataPrivacyExtra: [maxLengthValidationFunc(10000)],
    },
    informationOnRequestedBioSamples: {
      laboratoryResources: [requiredValidationFunc('string'), maxLengthValidationFunc(1000)],
      //rest Handled in component
    },
    cohorts: {
      selectedCohorts: [],
    },
  },
  requestedData: {
    patientInfo: [requiredValidationFunc('string'), maxLengthValidationFunc(10000)],
    dataInfo: [requiredValidationFunc('string'), maxLengthValidationFunc(10000)],
    desiredDataAmount: requiredValidationFunc('number'),
    desiredControlDataAmount: [requiredValidationFunc('number')],
  },
  registerInfo: {
    projectCategory: [requiredValidationFunc('string')],
    projectUrl: [urlValidationFunc(), maxLengthValidationFunc(200)],
    diagnoses: requiredValidationFunc('array'),
    procedures: requiredValidationFunc('array'),
    legalBasis: null,
    locations: [requiredValidationFunc('array')],
    startTime: [requiredValidationFunc('date')],
  },
  status: null,
}))

/** The wizard page a field belongs to, by its dotted path; undefined for a field no page lists. */
const stepOfFieldPath = (path: string): number | undefined =>
  Object.entries(stepFieldsMap)
    .filter(([, paths]) => paths.some((field) => path.startsWith(field) || field.startsWith(path)))
    .map(([step]) => Number(step))[0]

/**
 * S4 (TMF row Z-3): a configured application shows a page's red hints only after its first "Next Step"; until
 * then typing and leaving a field check nothing. An application only to MII or DIfE keeps today's rules.
 */
const rules = computed(() =>
  isConfiguredApplication.value
    ? quietRules(
        wizardRules.value,
        (path) => !configuredCheck.wasChecked((stepOfFieldPath(path) ?? activeStep.value) as CreatPrposalSteps),
      )
    : wizardRules.value,
)

// Helper function to check if proposal is in editable status
const isProposalEditable = () => {
  return ProposalPermissions.isProposalEditable(proposalForm.value, authStore.singleKnownRole)
}

// Comprehensive permission checks using utility functions
const proposalPermissions = computed(() => {
  if (!proposalForm.value) {
    return {
      isOwner: false,
      isParticipating: false,
      isResponsible: false,
      isEditor: false,
      hasEditingRights: false,
      canEdit: false,
      canSubmit: false,
      isReviewMode: true,
    }
  }

  return ProposalPermissions.getProposalPermissions(
    proposalForm.value,
    authStore.profile,
    proposalStore.currentProposal?.isParticipatingScientist,
    authStore.singleKnownRole,
  )
})

const isReviewMode = computed(() => {
  return proposalPermissions.value.isReviewMode
})
const isParticipatingScientist = computed(() => {
  return proposalStore.currentProposal?.isParticipatingScientist !== undefined
    ? proposalStore.currentProposal.isParticipatingScientist
    : false
})
const OpenProposalTasks = computed(() => {
  return commentStore.comments
    .filter((comment: ICommentDetail) => comment.type === CommentType.PROPOSAL_TASK)
    .filter((task: ICommentDetail) => !task.isDone)
})
const hasBiosamples = computed(() => {
  return proposalForm.value?.userProject.typeOfUse.usage?.includes(ProposalTypeOfUse.Biosample)
})
const isMIISelected = computed(() => {
  return platform?.value?.includes(PlatformIdentifier.Mii)
})

// Phase 1: an application to a configured data source. MII and DIfE applications never have one.
// A registering form takes no configured data source in delivery A (FDPG-26): it keeps today's steps and dialog.
const isConfiguredApplication = computed(
  () => !isRegisteringForm.value && (proposalForm.value?.configuredDataSources?.length ?? 0) > 0,
)
/** Built-in and configured data sources the application holds (FDPG-26: never both). */
const chosenDataSourceCount = computed(
  () =>
    (proposalForm.value?.selectedDataSources?.length ?? 0) + (proposalForm.value?.configuredDataSources?.length ?? 0),
)
const configuredPartSteps = computed(() => layoutStore.filteredSteps.map((item) => item.step))
watch(isConfiguredApplication, (isConfigured) => layoutStore.setIsConfiguredApplication(isConfigured), {
  immediate: true,
})

// FDPG-6: the guide page (page 2) and the final check (page 9) of a configured application.
const guideService = new GuideService()
const offeredDataSourcesStore = useOfferedDataSourcesStore()
/** The released guide page and statements; empty while none is released. */
const currentGuide = ref<IGuideVersion>()
/** The statements ticked on page 9. Not saved: each hand-in confirms them again. */
const confirmedStatementIds = ref<string[]>([])
const finalCheckParts = ref<IFinalCheckPart[]>([])
const isHandingIn = ref(false)
/** The last step: page 9 for a configured application, today's step 7 for MII and DIfE. */
const lastStep = computed(() =>
  isConfiguredApplication.value ? CreatPrposalSteps.FinalCheck : CreatPrposalSteps.ResearchProject,
)

/** A statement's id with both its texts: a tick stays only while all three are unchanged. */
const statementFingerprint = (statement: IFinalCheckStatement) =>
  JSON.stringify([statement.statementId, statement.text?.de ?? '', statement.text?.en ?? ''])

const loadGuide = async () => {
  const shownBefore = new Set((currentGuide.value?.statements ?? []).map(statementFingerprint))
  try {
    currentGuide.value = await guideService.getCurrent()
  } catch (error) {
    // Page 2 is skipped and page 9 shows no statements; the hand-in then fails with 409 if some are released.
    console.warn(error)
    currentGuide.value = undefined
  }
  // A reworded statement keeps its id (FDPG-6): the researcher ticks it again after reading the new wording.
  const unchangedIds = (currentGuide.value?.statements ?? [])
    .filter((statement) => shownBefore.has(statementFingerprint(statement)))
    .map((statement) => statement.statementId)
  // A data source's statements come with the application's form version, which never changes (FDPG-6).
  const dataSourceIds = dataSourceGuideTexts.value.flatMap((source) => source.statements.map((s) => s.statementId))
  confirmedStatementIds.value = confirmedStatementIds.value.filter(
    (id) => unchangedIds.includes(id) || dataSourceIds.includes(id),
  )
  updateHasGuidePage()
}

/** FDPG-6: page 2 shows while a shared guide is released or a chosen data source has notes. */
function updateHasGuidePage() {
  layoutStore.setHasReleasedGuide(
    !!currentGuide.value?.blocks.length || dataSourceGuideForms.value.some((source) => source.notes.length > 0),
  )
}
watch(
  isConfiguredApplication,
  async (isConfigured) => {
    if (isConfigured) {
      await loadGuide()
    } else {
      currentGuide.value = undefined
      confirmedStatementIds.value = []
      layoutStore.setHasReleasedGuide(false)
    }
  },
  { immediate: true },
)

// Keep biosamples state stable: clear/init only on BIOSAMPLE toggle to avoid empty autosaves
watch(hasBiosamples, async (enabled) => {
  const up = proposalForm.value?.userProject
  if (!up) return

  isBiosampleToggleInProgress.value = true

  if (!enabled) {
    if (up.informationOnRequestedBioSamples) {
      // Reset to an empty object that satisfies the type; payload transform will drop it when BIOSAMPLE is off
      ;(up as IUserProject).informationOnRequestedBioSamples = {
        noSampleRequired: false,
        laboratoryResources: '',
        biosamples: [],
      }
    }
  } else {
    if (!up.informationOnRequestedBioSamples) {
      up.informationOnRequestedBioSamples = {
        noSampleRequired: false,
        laboratoryResources: '',
        biosamples: [],
      }
    }
  }

  await nextTick()
  setTimeout(() => {
    isBiosampleToggleInProgress.value = false
  }, 100) // Cooldown to prevent autosave during toggle
})

const getFormValues = () => {
  const formData = transformForm(proposalForm.value, true)

  // Set type for registering forms
  if (isRegisteringForm.value) {
    formData.type = ProposalType.RegisteringForm
  } else {
    formData.type = ProposalType.ApplicationForm
  }

  // If MII is not selected, remove MII-specific fields
  if (!isMIISelected.value && !isRegisteringForm.value) {
    // Remove MII-specific fields
    delete formData.requestedData
    delete formData.userProject?.addressees
    delete formData.userProject?.resourceAndRecontact
    delete formData.userProject?.ethicVote
    delete formData.userProject?.informationOnRequestedBioSamples
    delete formData.userProject?.cohorts
    delete formData.userProject?.feasibility
    delete formData.userProject?.typeOfUse?.usage
    delete formData.userProject?.typeOfUse?.pseudonymizationInfo
    delete formData.userProject?.typeOfUse?.pseudonymizationInfoTexts
    delete formData.userProject?.propertyRights
    delete formData.userProject?.projectDetails?.simpleProjectDescription
    delete formData.userProject?.projectDetails?.department
    delete formData.userProject?.projectDetails?.executiveSummaryUac
  }

  return formData
}

const raiseErrors = (invalidFields: ValidateFieldsError) => {
  const errors: string[] = []
  Object.entries(invalidFields).forEach((value) => {
    value[1].forEach(({ field, message }) => {
      const rawFields = field?.split('.')
      if (rawFields) {
        const translatedField = t(`proposal.${rawFields[rawFields.length - 1]}`)
        errors.push(`${translatedField}: ${message}`)
      }
    })
  })
  showErrorMessage(errors)
}

interface IValidationErrorInfo {
  constraint: string
  message: string
  property: string
  code?: string
}

// ponytail: naive keyword heuristic for required-vs-invalid, upgrade to an explicit
// constraint->label map if a constraint gets misclassified
const isRequiredConstraint = (constraint: string) => /empty|defined|required/i.test(constraint)

const translateValidationError = ({ constraint, property }: IValidationErrorInfo) => {
  const translatedField = t(`proposal.${property.split('.').pop()}`)
  const kind = t(isRequiredConstraint(constraint) ? 'general.requiredField' : 'general.invalidField')
  return `${translatedField}: ${kind}`
}

// Handles both backend field validation errors (400 with { errors }) and generic failures
/**
 * FDPG-32: the API refuses a wave file that is no longer the current release, for example when Admin released a new
 * version after page 3 was opened. Only a reload shows the new release.
 */
const isWaveFileReplaced = (error: unknown) =>
  axios.isAxiosError(error) && error.response?.data?.code === 'WAVE_FILE_NOT_RELEASED'
/** Autosave says it once, not on every attempt, until a save goes through again. */
const hasToldWaveFileReplaced = ref(false)

const handleSaveError = (error: unknown) => {
  if (isWaveFileReplaced(error)) {
    showErrorMessage(t('proposal.variableSelection_fileReplaced'))
    return
  }
  const refusalReasons = configuredCheck.refusalReasons(error)
  if (refusalReasons.length > 0) {
    showErrorMessage(refusalReasons)
    return
  }
  const validationErrors = axios.isAxiosError(error) ? error.response?.data?.errors : undefined
  if (Array.isArray(validationErrors) && validationErrors.length > 0) {
    showErrorMessage(validationErrors.map(translateValidationError))
    return
  }
  const errorMessage = error instanceof Error ? error.message : t('general.failedSubmit')
  showErrorMessage(errorMessage)
}

const handleExportProposalPdfClick = async () => {
  if (proposalId.value && !isDownloadLoading.value) {
    await downloadFile()
  }
}
const handleTermsConfirm = async () => {
  isSubmissionDialogOpen.value = false
  try {
    // For published registering forms, keep them published and just update the data
    // (this will auto-set syncStatus to OUT_OF_SYNC on the backend)
    const isPublishedRegisteringForm =
      isRegisteringForm.value && proposalStore.currentProposal?.status === ProposalStatus.Published

    if (proposalId.value) {
      await proposalStore.updateProposal(proposalId.value, {
        ...getFormValues(),
        status: isPublishedRegisteringForm ? ProposalStatus.Published : ProposalStatus.FdpgCheck,
      })
    } else {
      await proposalStore.createProposal({ ...getFormValues(), status: ProposalStatus.FdpgCheck })
    }
    showSuccessMessage(t('general.submitted'))
    router.push({ name: RouteName.Dashboard })
  } catch (error: unknown) {
    handleSaveError(error)
  }
}

// FDPG-6: the question a form item asks, as its page shows it.
const questionOf = (field: FormField): string => {
  const element = field.$el
  const label =
    element?.querySelector?.('.fdpg-label') ??
    element?.previousElementSibling?.querySelector?.('.fdpg-label') ??
    (element?.previousElementSibling?.classList?.contains('fdpg-label') ? element.previousElementSibling : null)
  return (label && visibleLabelText(label)) || String(field.prop)
}

/** Page 9's status lines: the shared questions, then each configured data source's own part. */
const buildFinalCheckParts = (): IFinalCheckPart[] => {
  const allFields = formRef.value?.fields || []
  const missing: IFinalCheckMissingAnswer[] = []
  if (isProposalEditable()) {
    for (const step of configuredPartSteps.value) {
      const stepFields = getStepFields(allFields, stepFieldsMap[step] || []).filter(fieldHasRules)
      for (const field of stepFields) {
        const isMissing =
          field.validateState === 'error' || (field.validateState !== 'success' && !isFieldValidByValue(field))
        if (isMissing && !missing.some((answer) => answer.prop === String(field.prop))) {
          missing.push({ step, prop: String(field.prop), label: questionOf(field) })
        }
      }
    }
  }
  return [
    { key: 'shared', label: t('proposal.finalCheck_sharedPart'), missing },
    // A data source's part lists the variables of a Method B data dictionary (FDPG-32) and its own questions (FDPG-7);
    // the server checks both at hand-in.
    ...(proposalForm.value?.configuredDataSources ?? []).map((part) => ({
      key: part.key,
      label: dataSourceName(part.key),
      missing: isProposalEditable()
        ? [
            ...(missingWaveSelection(part, offeredDataSourcesStore.configuredByKey[part.key]?.variableMethod)
              ? missingVariablesOf(part)
              : []),
            ...configuredCheck.missingOfPart(part.key),
          ]
        : [],
    })),
  ]
}

/**
 * Page 9's lines for the variables of a Method B data source (FDPG-32): one for no wave chosen, else one per chosen
 * wave without a variable, named by its wave. Each link scrolls to that wave's list on page 3.
 */
const missingVariablesOf = (part: { key: string; waveSelections?: IWaveSelection[] }): IFinalCheckMissingAnswer[] => {
  const waves = part.waveSelections?.length ? wavesWithoutVariables(part) : [undefined]
  return waves.map((wave) => ({
    step: CreatPrposalSteps.Variables,
    prop: `waveSelections.${part.key}`,
    anchorId: waveAnchorId(wave),
    label: wave ? t('proposal.variableSelection_missingInWave', { wave }) : t('proposal.variableSelection_missing'),
  }))
}

/** The data source's name, as on page 1 (decision 9); its short name or key while the record is not loaded. */
const dataSourceName = (key: string): string => {
  const dataSource = offeredDataSourcesStore.configuredByKey[key]
  return localizedText(dataSource?.name, locale?.value ?? 'de') || dataSource?.shortName || key
}

/**
 * FDPG-6: each chosen data source's notes (page 2) and statements (page 9), from the released form version the
 * application holds. That version never changes, so they are read again only when the data source changes.
 */
const dataSourceGuideForms = ref<Omit<IDataSourceGuideTexts, 'label'>[]>([])
const dataSourceGuideTexts = computed<IDataSourceGuideTexts[]>(() =>
  dataSourceGuideForms.value.map((source) => ({ ...source, label: dataSourceName(source.key) })),
)
const loadDataSourceGuideTexts = async () => {
  const parts = proposalForm.value?.configuredDataSources ?? []
  try {
    const forms = await Promise.all(parts.map((part) => loadReleasedForm(part.key, part.formVersion)))
    dataSourceGuideForms.value = parts.map((part, index) => ({
      key: part.key,
      formVersion: part.formVersion,
      notes: forms[index].notes ?? [],
      statements: forms[index].statements ?? [],
    }))
  } catch (error) {
    // Page 9 then shows no statement of the data source; the hand-in is refused (400) and the page can be reloaded.
    console.warn(error)
    dataSourceGuideForms.value = []
  }
  updateHasGuidePage()
}
watch(
  () =>
    (proposalForm.value?.configuredDataSources ?? [])
      .filter((part) => part.formVersion)
      .map((part) => `${part.key}@${part.formVersion}`)
      .join(','),
  loadDataSourceGuideTexts,
  { immediate: true },
)

/** FDPG-6: the data sources whose notes tab the researcher has opened, stored with the application. */
const openedNoteKeys = computed(() =>
  (proposalForm.value?.configuredDataSources ?? []).filter((part) => part.notesOpened).map((part) => part.key),
)
const markNotesOpened = (key: string) => {
  if (isReviewMode.value || !isProposalEditable()) {
    return
  }
  const part = proposalForm.value?.configuredDataSources?.find((candidate) => candidate.key === key)
  if (part && !part.notesOpened) {
    // The autosave stores it with the application.
    part.notesOpened = true
  }
}

/** FDPG-6: the version the hand-in creates: 0.1 the first time for a configured application, else as today. */
const nextVersionLabel = computed(() =>
  nextHandInVersionLabel(proposalForm.value?.version, !!proposalForm.value?.submittedAt, isConfiguredApplication.value),
)

const refreshFinalCheck = async () => {
  if (!formRef.value) {
    return
  }
  if (isProposalEditable()) {
    await configuredCheck.checkAll()
    await formRef.value.validate(() => {})
    await waitForValidation()
    await updateStepStatus()
  }
  await Promise.all(
    (proposalForm.value?.configuredDataSources ?? []).map((part) => offeredDataSourcesStore.loadOne(part.key)),
  )
  finalCheckParts.value = buildFinalCheckParts()
}

const goToAnswer = (answer: IFinalCheckMissingAnswer) => {
  layoutStore.setActiveStep(answer.step as CreatPrposalSteps)
  // After the page's own scroll to the top (layout store, 100 ms).
  setTimeout(() => {
    if (answer.anchorId) {
      document.getElementById(answer.anchorId)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } else {
      formRef.value?.scrollToField(answer.prop)
    }
  }, 200)
}

const finalCheckBlockers = computed(() =>
  getFinalCheckBlockers({
    parts: finalCheckParts.value,
    guide: currentGuide.value,
    confirmedStatementIds: confirmedStatementIds.value,
    dataSources: dataSourceGuideTexts.value,
    hasOpenTasks: hasOpenReworkTasks(),
    isSaved: !!proposalId.value,
  }),
)
const canHandInConfigured = computed(() => canHandIn(finalCheckBlockers.value) && !isHandingIn.value)
/** Why "Submit application" is not possible yet; empty when it is. */
const handInReason = computed(() => {
  const blockers = finalCheckBlockers.value
  const reasons = [
    blockers.notSaved ? t('proposal.finalCheck_whyNotSaved') : '',
    blockers.missingAnswers ? t('proposal.finalCheck_whyAnswers', { count: blockers.missingAnswers }) : '',
    blockers.openStatements ? t('proposal.finalCheck_whyStatements', { count: blockers.openStatements }) : '',
    blockers.openTasks ? t('proposal.finalCheck_whyTasks') : '',
  ].filter(Boolean)
  return reasons.length ? t('proposal.finalCheck_notPossibleYet', { reasons: reasons.join('; ') }) : ''
})

const handInConfiguredApplication = async () => {
  if (!proposalId.value || !canHandInConfigured.value) {
    return
  }
  try {
    await ElMessageBox.confirm(
      t('proposal.finalCheck_confirmHandIn', {
        version: nextVersionLabel.value,
        abbreviation: projectDisplayName(proposalForm.value),
      }),
      t('proposal.submitApplication'),
      { confirmButtonText: t('general.confirm'), cancelButtonText: t('general.cancel') },
    )
  } catch {
    return
  }
  isHandingIn.value = true
  try {
    const finalCheck: IFinalCheckHandIn = {
      guideVersion: currentGuide.value?.version,
      confirmedStatementIds: [...confirmedStatementIds.value],
    }
    const handIn: DeepPartial<IProposal> & { finalCheck: IFinalCheckHandIn } = {
      ...getFormValues(),
      status: ProposalStatus.FdpgCheck,
      finalCheck,
    }
    await proposalStore.updateProposal(proposalId.value, handIn)
    showSuccessMessage(t('general.submitted'))
    router.push({ name: RouteName.Dashboard })
  } catch (error: unknown) {
    if (httpStatus(error) === 409) {
      // Admin released new statements since page 9 was opened: show them, to be ticked again.
      await loadGuide()
      showErrorMessage(t('proposal.finalCheck_statementsChanged'))
    } else {
      handleSaveError(error)
    }
  } finally {
    isHandingIn.value = false
  }
}

// Helper function to get applied rules for a field
const getAppliedRules = (field: FormField) => {
  return {
    componentRules: getRulesArray(field.rules),
    formRules: getFormRuleArrayFromPath(rules.value, field.prop as string),
  }
}

// Helper function to check if field has validation rules
const fieldHasRules = (field: FormField) => {
  const appliedRules = getAppliedRules(field)
  return [...appliedRules.formRules, ...appliedRules.componentRules].length > 0
}

// Helper function to get fields belonging to a step
const getStepFields = (allFields: FormField[], stepFieldPaths: string[]) => {
  return allFields.filter((field) => stepFieldPaths.some((fieldPath) => field.prop?.toString().startsWith(fieldPath)))
}

// Helper function to validate a single field
const validateSingleField = async (field: FormField): Promise<boolean> => {
  if (!field.prop) return true
  if (!isProposalEditable()) return true

  try {
    let hasErrors = false
    await formRef.value?.validateField([field.prop], (valid, invalidFields) => {
      if (invalidFields && Object.keys(invalidFields).length > 0) {
        hasErrors = true
      }
    })
    return !hasErrors
  } catch (error) {
    return false
  }
}

// Helper function to validate step fields
const validateStepFields = async (stepFields: FormField[]): Promise<boolean> => {
  // Skip validation for non-editable proposals
  if (!isProposalEditable()) return true
  const validationResults = await Promise.all(stepFields.map((field) => validateSingleField(field)))
  return validationResults.every((result) => result)
}

// Helper function to get step progression order
const getStepProgressionOrder = () => {
  // FDPG-6: a configured application goes by page order, so "Next Step" on page 2 checks page 1 only.
  if (isConfiguredApplication.value) {
    return configuredPartSteps.value
  }
  return Object.keys(CreatPrposalSteps).map((key) => CreatPrposalSteps[key as keyof typeof CreatPrposalSteps])
}

const prevStep = () => {
  layoutStore.prevStep()
}

const nextStep = async () => {
  const stepProgressionOrder = getStepProgressionOrder()
  const currentStepIndex = stepProgressionOrder.indexOf(activeStep.value)
  const stepsToValidate = stepProgressionOrder.slice(0, currentStepIndex + 1)

  const allFields = formRef.value?.fields || []

  // Validate all steps up to current step
  const hasValidationErrors = await validateSteps(stepsToValidate, allFields)
  // FDPG-7: the data source's own questions, checked like the page's fields
  const missingOwnAnswers = isProposalEditable()
    ? (await Promise.all(stepsToValidate.map((step) => configuredCheck.checkStep(step)))).flat()
    : []

  // Ensure validation states have settled before computing step status
  await waitForValidation()

  // Update step statuses
  await updateValidatedStepsStatus(stepsToValidate)

  // Don't proceed if there are validation errors
  if (hasValidationErrors || missingOwnAnswers.length > 0) {
    const firstHere = missingOwnAnswers.find((answer) => answer.step === activeStep.value)
    if (!hasValidationErrors && firstHere?.anchorId) {
      document.getElementById(firstHere.anchorId)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
    return
  }

  layoutStore.nextStep()
}

// Helper function to validate multiple steps
const validateSteps = async (stepsToValidate: number[], allFields: FormField[]): Promise<boolean> => {
  // For non-editable proposals, treat as having no validation errors
  if (!isProposalEditable()) return false
  for (const stepValue of stepsToValidate) {
    const stepFieldPaths = stepFieldsMap[stepValue] || []

    if (stepFieldPaths.length === 0) continue

    const stepFields = getStepFields(allFields, stepFieldPaths)
    const isStepValid = await validateStepFields(stepFields)

    if (!isStepValid) {
      return true // has errors
    }
  }
  return false // no errors
}
const handleSubmit = async () => {
  // Skip validation flow if proposal is not editable
  if (!isProposalEditable()) {
    await updateStepStatus()
    return
  }
  // Validate all fields before submission
  await formRef.value?.validate(() => {})
  await waitForValidation()
  await updateStepStatus()
  isSubmissionDialogOpen.value = true
}

// Helper function to check if step is valid based on field states and values
const isStepValidByFieldStates = (stepFields: FormField[]) => {
  const fieldsWithRules = stepFields.filter(fieldHasRules)

  if (fieldsWithRules.length === 0) return true

  for (const field of fieldsWithRules) {
    // Hard failure if any field is explicitly in error
    if (field.validateState === 'error') return false

    // If field has succeeded, continue
    if (field.validateState === 'success') continue

    // If field hasn't been validated yet, fall back to value-based check
    if (!isFieldValidByValue(field)) return false
  }

  return true
}

// Helper function to get step key from step value
const getStepKey = (stepValue: number) => {
  return CreatPrposalSteps[stepValue] as keyof typeof CreatPrposalSteps
}

/**
 * FDPG-6: pages 2 and 9 have no fields of their own. Page 2 never blocks and is never "finished"; page 9 is finished
 * by the hand-in only. `undefined` for every other page, whose status comes from its fields.
 */
const finalCheckPageStatusOf = (stepValue: number): boolean | null | undefined => {
  if (stepValue === CreatPrposalSteps.Guide) {
    return null
  }
  if (stepValue === CreatPrposalSteps.FinalCheck) {
    const status = proposalForm.value?.status
    return status && status !== ProposalStatus.Draft && status !== ProposalStatus.Rework ? true : null
  }
  return undefined
}
watch(
  [isConfiguredApplication, () => proposalForm.value?.status],
  ([isConfigured]) => {
    if (isConfigured) {
      layoutStore.updateStepStatus('FinalCheck', finalCheckPageStatusOf(CreatPrposalSteps.FinalCheck) ?? null)
    }
  },
  { flush: 'post' },
)

// Helper function to update a single step status
const updateSingleStepStatus = (stepValue: number, allFields: FormField[]) => {
  const fixedStatus = finalCheckPageStatusOf(stepValue)
  if (fixedStatus !== undefined) {
    layoutStore.updateStepStatus(getStepKey(stepValue), fixedStatus)
    return
  }
  const stepFieldPaths = stepFieldsMap[stepValue] || []
  const stepFields = getStepFields(allFields, stepFieldPaths)
  const isStepValid = isStepValidByFieldStates(stepFields) && !configuredCheck.missingOnStep(stepValue).length
  const stepKey = getStepKey(stepValue)

  layoutStore.updateStepStatus(stepKey, isStepValid)
}

const updateStepStatus = async () => {
  if (!formRef.value) return

  const allFields = formRef.value.fields || []

  // Update status for all steps
  Object.keys(stepFieldsMap).forEach((step) => {
    updateSingleStepStatus(parseInt(step), allFields)
  })
}

const updateCurrentStepStatus = async () => {
  if (!formRef.value) return

  const allFields = formRef.value.fields || []
  updateSingleStepStatus(activeStep.value, allFields)
}

const updateValidatedStepsStatus = async (stepsToUpdate: number[]) => {
  if (!formRef.value) return

  const allFields = formRef.value.fields || []

  // Update status for specified steps only
  stepsToUpdate.forEach((stepValue) => {
    updateSingleStepStatus(stepValue, allFields)
  })
}

let initialLoad = true

// Add a flag to prevent watchers from interfering with initial validation
let isInitialValidationComplete = false

const onValidate = async (prop: FormItemProp, isValid: boolean) => {
  // No validation here - only update progress
  if (initialLoad) return
  // Skip any validation-triggered progress updates when not editable
  if (!isProposalEditable()) return
  await updateProgressOnly()
}

// Helper function to check if auto-save should be skipped
const shouldSkipAutoSave = () => {
  // Skip if proposal is not in editable state
  if (!isProposalEditable()) {
    return true
  }

  // Skip if in the middle of a manual save
  if (bypassDebounce.value) {
    return true
  }

  // Skip if form hasn't changed
  if (!hasFormChanged.value) {
    return true
  }

  // Skip for new proposals without project abbreviation. A configured data source needs none (FDPG-7): adding one
  // creates the application.
  if (!proposalId.value && !proposalForm.value?.projectAbbreviation?.trim() && !isConfiguredApplication.value) {
    return true
  }

  // Skip autosave during BIOSAMPLE toggle stabilization
  if (isBiosampleToggleInProgress.value) {
    return true
  }

  return false
}

// Helper function to validate project abbreviation
const validateProjectAbbreviation = async (): Promise<boolean> => {
  let invalidFields: ValidateFieldsError | undefined
  await formRef.value?.validateField(
    ['projectAbbreviation'],
    (_isValid: boolean, invalidFieldsResult?: ValidateFieldsError) => {
      invalidFields = invalidFieldsResult
    },
  )

  if (invalidFields && Object.keys(invalidFields).length > 0) {
    raiseErrors(invalidFields)
    return false
  }
  return true
}

// Helper function to save existing proposal
const saveExistingProposal = async () => {
  const saveResult = await proposalStore.updateProposal(proposalId.value, {
    ...getFormValues(),
  })
  proposalStore.currentProposal = transformForm(saveResult) as IProposal
}

// Helper function to create new proposal
const createNewProposal = async () => {
  if (!proposalForm.value?.projectAbbreviation?.trim() && !isConfiguredApplication.value) {
    return
  }

  const isValid = await validateProjectAbbreviation()
  if (!isValid) {
    bypassDebounce.value = false
    return
  }

  const saveResult = await proposalStore.createProposal({
    ...getFormValues(),
    status: ProposalStatus.Draft,
  })
  proposalStore.currentProposal = transformForm(saveResult) as IProposal
  await setUpPage()
}

// Auto-save function without validation
const autoSaveDraft = async () => {
  if (shouldSkipAutoSave()) {
    return
  }

  isAutoSaving.value = true

  try {
    if (proposalId.value) {
      await saveExistingProposal()
    } else {
      await createNewProposal()
    }
    hasFormChanged.value = false
    hasToldWaveFileReplaced.value = false
  } catch (error: unknown) {
    // Silently fail for auto-save to avoid disrupting user experience, except when only a reload helps (FDPG-32).
    if (isWaveFileReplaced(error) && !hasToldWaveFileReplaced.value) {
      hasToldWaveFileReplaced.value = true
      handleSaveError(error)
    }
  } finally {
    isAutoSaving.value = false
  }
}

// Helper function to check if manual save should be skipped
const shouldSkipManualSave = () => {
  return !isProposalEditable()
}

// Helper function to perform form validation
const performFormValidation = async (): Promise<boolean> => {
  // Skip validation for non-editable proposals
  if (!isProposalEditable()) return true
  await formRef.value?.validate(() => {})
  await waitForValidation()
  await updateStepStatus()

  const isValid = await validateProjectAbbreviation()
  if (!isValid) {
    bypassDebounce.value = false
    return false
  }
  return true
}

// Helper function to save proposal with success message
const saveProposalWithMessage = async () => {
  try {
    let saveResult
    if (proposalId.value) {
      saveResult = await proposalStore.updateProposal(proposalId.value, {
        ...getFormValues(),
      })
    } else {
      saveResult = await proposalStore.createProposal({
        ...getFormValues(),
        status: ProposalStatus.Draft,
      })
    }

    proposalStore.currentProposal = transformForm(saveResult) as IProposal
    showSuccessMessage(t('general.savedAsDraft'))
  } catch (error: unknown) {
    handleSaveError(error)
  }
}

// Update handleSaveDraft to validate all fields
const handleSaveDraft = async () => {
  if (shouldSkipManualSave()) {
    return
  }

  bypassDebounce.value = true

  const stepProgressionOrder = getStepProgressionOrder()
  const currentStepIndex = stepProgressionOrder.indexOf(activeStep.value)
  const stepsToValidate = stepProgressionOrder.slice(0, currentStepIndex + 1)
  const allFields = formRef.value?.fields || []
  const hasValidationErrors = await validateSteps(stepsToValidate, allFields)

  const currentStepFieldPaths = stepFieldsMap[activeStep.value] || []
  const currentStepFields = getStepFields(allFields, currentStepFieldPaths)
  const validationPromises = currentStepFields
    .filter(fieldHasRules)
    .map((field) => formRef.value?.validateField([field.prop]).catch(() => {})) // Catch errors to prevent stopping

  await Promise.all(validationPromises)

  // Ensure all field validateStates are updated before updating step status
  await waitForValidation()
  await updateValidatedStepsStatus(stepsToValidate)
  if (hasValidationErrors) {
    bypassDebounce.value = false
  }
  await saveProposalWithMessage()
  await setUpPage()

  bypassDebounce.value = false
  isSubmissionDialogOpen.value = false
}

const authStore = useAuthStore()

// Debounced auto-save function
const debouncedAutoSave = debounce(autoSaveDraft, 2000) // 2 second delay

// Auto-save watcher - MODIFY TO NOT INTERFERE WITH INITIAL VALIDATION
watch(
  () => proposalForm.value,
  () => {
    if (initialLoad) return
    layoutStore.setFormTouched(true)

    if (proposalForm.value) {
      hasFormChanged.value = true
      debouncedAutoSave()

      // Only call updateProgressOnly after initial validation is complete
      if (isInitialValidationComplete) {
        updateProgressOnly()
      }
    }
  },
  { deep: true },
)

// Helper function to check if field is valid by value
const isFieldValidByValue = (field: FormField): boolean => {
  const fieldPath = field.prop as string
  const fieldValue = getFieldValue(fieldPath)
  const isFilled = isFieldMeaningfullyFilled(fieldValue)

  const appliedRules = getAppliedRules(field)
  const isRequired = [...appliedRules.formRules, ...appliedRules.componentRules].some((rule) => rule.required)

  // Required fields must be filled
  if (isRequired && !isFilled) {
    return false
  }

  // Optional fields are valid if empty or filled
  return true
}

// Helper function to validate step silently
const validateStepSilently = (stepNumber: number, allFields: FormField[]): boolean => {
  const stepFieldPaths = stepFieldsMap[stepNumber] || []
  const stepFields = getStepFields(allFields, stepFieldPaths)
  const fieldsWithRules = stepFields.filter(fieldHasRules)

  if (fieldsWithRules.length === 0) {
    return true
  }

  return fieldsWithRules.every(isFieldValidByValue)
}

// Helper function to get step key from step number
const getStepKeyFromNumber = (stepNumber: number) => {
  return Object.keys(CreatPrposalSteps).find(
    (key) => CreatPrposalSteps[key as keyof typeof CreatPrposalSteps] === stepNumber && isNaN(Number(key)),
  ) as keyof typeof CreatPrposalSteps
}

const validateFormSilently = async () => {
  if (!formRef.value) {
    return
  }
  // Do not run silent validation when proposal is not editable
  if (!isProposalEditable()) return
  await configuredCheck.ready()

  const allFields = formRef.value.fields || []

  // Validate each step silently
  Object.keys(stepFieldsMap).forEach((step) => {
    const stepNumber = parseInt(step)
    const isStepValid = validateStepSilently(stepNumber, allFields) && !configuredCheck.missingOnStep(stepNumber).length
    if (isStepValid) {
      const stepKey = getStepKeyFromNumber(stepNumber)
      layoutStore.updateStepStatus(stepKey, isStepValid)
    }
  })
}

// Helper function to set up breadcrumbs
const setupBreadcrumbs = () => {
  const lastDashboard = layoutStore.lastDashboard
  layoutStore.setBreadcrumbs([
    {
      name: lastDashboard,
      displayName: getLastDashboardTitle(lastDashboard),
    },
    {
      name: RouteName.ProposalDetails,
      params: proposalForm.value?._id ? { id: proposalForm.value._id } : undefined,
      displayName: projectDisplayName(proposalForm.value) || 'proposal.mIIUsageApplicationForm',
    },
  ])
}

// Helper function to handle validation for existing proposals
const handleExistingProposalValidation = async () => {
  const isEditable = isProposalEditable()

  if (isEditable) {
    await nextTick()
    await validateFormSilently()
  }

  isInitialValidationComplete = true
}

const setUpPage = async () => {
  proposalForm.value = transformForm(proposalStore.currentProposal, false, authStore.profile) as IProposal
  setupBreadcrumbs()

  await nextTick()

  // Handle validation based on proposal type
  if (params.id) {
    // For existing proposals, perform initial validation
    await handleExistingProposalValidation()
  } else {
    // For new proposals, mark validation as complete immediately
    isInitialValidationComplete = true
  }

  initialLoad = false
}

const scrollToAnchor = async () => {
  if (query.anchor) {
    await nextTick()
    const element = document.getElementById(query.anchor as string)
    if (element) {
      // The wizard only renders the active step's content (others are v-show hidden), so
      // the anchor's step must become active before scrollIntoView can have any visible effect.
      const stepWrapper = typeof element.closest === 'function' ? element.closest('[data-step]') : null
      if (stepWrapper instanceof HTMLElement) {
        const step = Number(stepWrapper.dataset.step) as CreatPrposalSteps
        if (step && step !== layoutStore.activeStep) {
          layoutStore.activeStep = step
          await nextTick()
        }
      }
      element.scrollIntoView({ block: 'start', behavior: 'smooth' })
    }
  }
}
// Helper function to check if there are open tasks for rework
const hasOpenReworkTasks = () => {
  return OpenProposalTasks.value.length > 0 && proposalForm.value?.status === ProposalStatus.Rework
}

const setValidationStatus = () => {
  const hasOpenTasks = hasOpenReworkTasks()
  isValidToSubmit.value = allFieldsValid.value && !!proposalId.value && !hasOpenTasks
}

// Helper function to check if field is required
const isFieldRequired = (field: FormField): boolean => {
  const appliedRules = getAppliedRules(field)
  return [...appliedRules.formRules, ...appliedRules.componentRules].filter((rule) => rule.required).length > 0
}

// Helper function to check if field is valid and filled
const isFieldValidAndFilled = (field: FormField): boolean => {
  const fieldPath = field.prop as string
  const fieldValue = getFieldValue(fieldPath)
  const isFilled = isFieldMeaningfullyFilled(fieldValue)
  return isFilled && field.validateState !== 'error'
}

// Helper function to check if all fields are valid
const areAllFieldsValid = (requiredFields: FormField[], allFields: FormField[]): boolean => {
  const requiredFieldsValid = requiredFields.every((field) => {
    const fieldPath = field.prop as string
    const fieldValue = getFieldValue(fieldPath)
    return isFieldMeaningfullyFilled(fieldValue) && field.validateState !== 'error'
  })

  const allFieldsNoErrors = allFields.every((field) => field.validateState !== 'error')

  return requiredFieldsValid && allFieldsNoErrors
}

// Function to track progress without showing validation errors
const updateProgressOnly = async () => {
  await nextTick()

  if (!formRef.value) {
    return
  }

  const allFields = formRef.value.fields
  if (!allFields) {
    allFieldsValid.value = false
    return
  }

  // Get required fields and update totals
  const requiredFields = allFields.filter(isFieldRequired)
  layoutStore.setTotalRequiredFields(requiredFields.length)

  // Count valid fields
  const validatedFields = requiredFields.filter(isFieldValidAndFilled).length
  layoutStore.setValidatedFields(validatedFields)

  // Update overall validity status
  allFieldsValid.value = areAllFieldsValid(requiredFields, allFields)
}

// Function to get field value by path
const getFieldValue = (path: string) => {
  if (!proposalForm.value) return undefined

  const keys = path.split('.')
  let current: Record<string, unknown> = proposalForm.value as unknown as Record<string, unknown>

  for (const key of keys) {
    if (current[key] === undefined) {
      return undefined
    }
    current = current[key]
  }

  return current
}

// Function to check if a field has meaningful content
const isFieldMeaningfullyFilled = (value: unknown): boolean => {
  if (value === undefined || value === null) return false

  // Handle strings
  if (typeof value === 'string') {
    return value.trim() !== ''
  }

  // Handle arrays
  if (Array.isArray(value)) {
    return value.length > 0
  }

  // Handle objects
  if (typeof value === 'object') {
    // Check if object has any non-empty properties
    return Object.keys(value).some((key) => {
      const propValue = value[key]
      if (propValue === undefined || propValue === null) return false
      if (typeof propValue === 'string') return propValue.trim() !== ''
      if (Array.isArray(propValue)) return propValue.length > 0
      if (typeof propValue === 'object') return isFieldMeaningfullyFilled(propValue)
      return true
    })
  }

  // Handle numbers, booleans, etc.
  return true
}

const waitForValidation = async () => {
  await nextTick()

  if (formRef.value) {
    const formRules = rules.value
    const allFields = formRef.value.fields

    if (!allFields) {
      allFieldsValid.value = false
      return
    }

    // Get fields with any validation rules (for progress tracking, we still use required fields)
    const requiredFields = allFields.filter((field) => {
      const appliedRules = {
        componentRules: getRulesArray(field.rules),
        formRules: getFormRuleArrayFromPath(formRules, field.prop as string),
      }

      return [...appliedRules.formRules, ...appliedRules.componentRules].filter((rule) => rule.required).length > 0
    })

    layoutStore.setTotalRequiredFields(requiredFields.length)

    await Promise.all(
      allFields.map(
        (field) =>
          new Promise<void>((resolve) => {
            if (field.validateState !== 'validating') {
              resolve()
            } else {
              const unwatch = watch(
                () => field.validateState,
                (newState) => {
                  if (newState === 'success' || newState === 'error') {
                    unwatch()
                    resolve()
                  }
                },
              )
            }
          }),
      ),
    )

    const validatedFields = requiredFields.filter((field) => field.validateState === 'success').length
    layoutStore.setValidatedFields(validatedFields)

    // Form is valid when ALL fields (required and non-required) have no errors
    allFieldsValid.value = allFields.every((field) => field.validateState !== 'error')
  }
}

const getRulesArray = (rules: FormItemRule | FormItemRule[] | undefined): FormItemRule[] => {
  if (!rules) return []
  return Array.isArray(rules) ? rules.map((rule) => rule) : [rules]
}

const getFormRuleArrayFromPath = (obj: Record<string, any>, path?: string) => {
  if (!obj || !path) return []

  // Split the path into keys
  const keys = path.split('.')

  let current = obj

  for (const key of keys) {
    if (current[key] === undefined) {
      // Path not fully matched
      return []
    }
    current = current[key]
  }

  // If the final value is an array, return it
  if (Array.isArray(current)) {
    return current
  }

  if (!current) {
    return []
  }

  return [current]
}

const toggleShoppingList = () => {
  // FDPG-27: a configured data source shows in "Your selection" on page 1 only, so its list icon goes there.
  if (isConfiguredApplication.value) {
    layoutStore.goToStep(CreatPrposalSteps.DataSources)
    return
  }
  layoutStore.toggleShoppingList()
}

watch(
  ethicVoteUploads,
  (newEthicVoteUploads) => {
    if (newEthicVoteUploads?.length) {
      formRef.value?.validateField(['userProject.ethicVote.ethicVoteUploads'], () => {})
    }
  },
  {
    deep: true,
  },
)
watch(
  OpenProposalTasks,
  () => {
    setValidationStatus()
  },
  { deep: true, immediate: true },
)
watch(
  chosenDataSourceCount,
  (count) => {
    layoutStore.setDatasourceSelected(count > 0)
  },
  { immediate: true },
)

watch(
  () => activeStep.value,
  async (step) => {
    if (step === CreatPrposalSteps.FinalCheck && isConfiguredApplication.value) {
      await refreshFinalCheck()
    }
  },
)

watch(
  () => activeStep.value,
  async (newStep, oldStep) => {
    if (newStep !== oldStep) {
      const allFields = formRef.value?.fields || []
      // Validate old step fields
      const stepFieldPaths = stepFieldsMap[oldStep] || []
      const oldStepFields = getStepFields(allFields, stepFieldPaths)
      await validateStepFields(oldStepFields)
      if (isProposalEditable()) {
        await configuredCheck.checkStep(oldStep)
      }
      // Wait for validation to settle before updating status
      await waitForValidation()
      // Update step statuses
      await updateValidatedStepsStatus([oldStep])
    }
  },
)

onMounted(async () => {
  // Reset progress on mount
  layoutStore.setTotalRequiredFields(0)
  layoutStore.setValidatedFields(0)
  layoutStore.setFormTouched(false)

  // MOVE resetSteps() HERE - before any validation
  layoutStore.resetSteps()

  const locations = await locationStore.getAllActive()
  allLocations.value = locations.filter((location) => location.dataIntegrationCenter)

  try {
    await proposalStore.setCurrentProposal(params.id as string)
    // An old DIfE application opens read-only on the review page, for every role (FDPG-26).
    if (params.id && holdsLegacyDife(proposalStore.currentProposal)) {
      await router.replace({ name: RouteName.ReviewProposal, params: { id: params.id as string } })
      return
    }
    await setUpPage()
  } catch (error) {
    showErrorMessage(t('general.failedToLoadData'))
    router.push({ name: RouteName.Dashboard })
  }

  if (params.id) {
    try {
      await commentStore.fetchAll({ proposalId: params.id as string })

      // After comments are loaded, ensure validation and progress are updated
      const isEditable =
        proposalStore.currentProposal?.status === ProposalStatus.Draft ||
        proposalStore.currentProposal?.status === ProposalStatus.Rework

      if (isEditable) {
        await nextTick()
        await validateFormSilently()
        await updateProgressOnly()
      }

      await scrollToAnchor()
    } catch (error) {
      showErrorMessage(t('general.failedToLoadData'))
    }
  }

  // REMOVE layoutStore.resetSteps() from here

  const isDateDefined =
    proposalForm.value?.userProject.generalProjectInformation.desiredStartTimeType === 'later'
      ? proposalForm.value?.userProject.generalProjectInformation.desiredStartTime
      : true
  const isEditable =
    proposalStore.currentProposal?.status === ProposalStatus.Draft ||
    proposalStore.currentProposal?.status === ProposalStatus.Rework
  if (params.id && isDateDefined && isEditable && formRef.value) {
    let invalidFields: ValidateFieldsError | undefined
    try {
      await formRef.value.validateField(
        'userProject.generalProjectInformation.desiredStartTime',
        (_isValid: boolean, invalidFieldsResult?: ValidateFieldsError) => {
          invalidFields = invalidFieldsResult
        },
      )

      if (invalidFields && Object.keys(invalidFields).length > 0) {
        raiseErrors(invalidFields)
        return
      }
    } catch (error) {
      // Error validating desiredStartTime field
    }
  }

  // Update progress and set up watchers after silent validation is complete
  await updateProgressOnly()

  watch(() => proposalForm.value, updateProgressOnly, { deep: true })
  watch(() => [allFieldsValid.value, proposalId.value], setValidationStatus, { deep: true })
  setValidationStatus()
})
</script>

<style lang="scss">
@use '@/assets/sass/variable' as *;

.fdpg-new-proposal-page {
  counter-reset: large-label;

  flex-direction: column;
  padding-bottom: 100px;
  position: relative;

  .fdpg-validation-hint {
    display: block;
    color: $blue;
    font-size: 12px;
    margin-top: 4px;
  }

  .lead {
    margin-bottom: 37px;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .abbreviation {
    margin-bottom: 53px;
  }
  .form-label-mb-3 {
    margin-bottom: 3rem;
  }
  .form-group-wrapper {
    padding: 20px;
    border-radius: 10px;
    margin-bottom: 52px;
    background-color: $gray-300;

    .form-label-mt-4 {
      margin-top: 4px;
    }

    .form-label-mb-9 {
      margin-bottom: 9px;
    }

    & + .form-group-wrapper {
      margin-top: -32px;
    }

    &.form-group-wrapper--collapsed {
      display: flex;
      padding: 14px 20px;
      align-items: center;
      justify-content: space-between;

      h6 {
        text-overflow: ellipsis;
        overflow: hidden;
        white-space: nowrap;
        padding-right: 2.5em;

        &.invalid-form {
          color: $error;
        }

        margin: 0;
        font-size: 20px;
        color: $gray-900;
      }

      .form-group-wrapper--collapsed__actions {
        min-width: fit-content;
      }
    }
  }

  .add-more-button {
    display: block;

    .add-text {
      margin-left: 13px;
    }

    &.add-more-button--another-person {
      margin-bottom: 49px;
    }

    &.add-more-button--publication {
      margin-bottom: 41px;
    }

    &.add-more-button--biosample {
      margin-top: -29px;
      margin-bottom: -3px;
    }
  }

  .action-wrapper {
    display: flex;
    justify-content: space-between;
    margin-top: 25px;

    .text-right {
      text-align: right;
    }

    .submit-why {
      margin-right: 12px;
      color: $gray-900;
    }

    @media (max-width: $sm) {
      .el-button {
        width: 100%;
        margin: 0 0 20px 0;
      }
    }
  }

  p {
    &.desc {
      color: $black;
      font-size: 16px;
      margin-top: 2px;
    }

    &.description {
      color: $black;
      font-size: 16px;
      margin: 22px 0 28px;
    }

    &.example {
      font-size: 12px;
      color: $gray-900;
      margin-top: 7px;
      margin-bottom: -6px;
    }
  }

  .upload-button {
    i::before {
      transform: rotate(90deg);
    }
  }
}
.shopping-list-open {
  position: unset;
}
.align-right {
  justify-content: end !important;
}

.auto-save-indicator {
  display: flex;
  justify-content: center;
  margin-bottom: 1rem;

  .auto-save-status {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.875rem;
    padding: 0.5rem 1rem;
    border-radius: 0.375rem;

    &.saving {
      color: #409eff;
      background-color: #ecf5ff;

      i {
        animation: spin 1s linear infinite;
      }
    }

    &.pending {
      color: #e6a23c;
      background-color: #fdf6ec;
    }

    &.saved {
      color: #67c23a;
      background-color: #f0f9ff;
    }
  }
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
</style>
