import type { IWaveSelection } from './data-dictionary.types'
import type { CardType } from '@/types/component.types'
import type { Countries } from '@/types/location.enum'
import type { Department } from './department.enum'
import type { Role } from './oidc.types'
import type { PanelQuery } from './sort-filter.types'
import type { UploadType } from './upload.types'
import type { IVersion } from './version.interface'
import type { ILocalizedText } from './data-source-config.types'
import type { PublicationType } from './publication-type.enum'
import type { Deadlines } from './due-date.enum'
// Legacy DIfE display (PHASE1-RULES decision 2): the DIfE types below describe what old applications store.
import type { DifeTypeOfUse } from './dife-type-of-use.enum'
import type { PlatformIdentifier } from './platform-identifier.enum'
import type { PseudonymizationInfoOptions } from './PseudonymizationInfo.enum'
import { ProposalType } from './proposal-type.enum'

export interface WithIdAndIsDone {
  isDone?: boolean
  _id?: string
}

export type SortableFields = keyof Pick<
  IProposal,
  'submittedAt' | 'ownerName' | 'dueDateForStatus' | 'projectAbbreviation'
>

export enum ProposalStatus {
  Draft = 'DRAFT',
  Rejected = 'REJECTED',
  Archived = 'ARCHIVED',
  Rework = 'REWORK',
  FdpgCheck = 'FDPG_CHECK',
  LocationCheck = 'LOCATION_CHECK',
  Contracting = 'CONTRACTING',
  ExpectDataDelivery = 'EXPECT_DATA_DELIVERY',
  DataResearch = 'DATA_RESEARCH',
  DataCorrupt = 'DATA_CORRUPT',
  FinishedProject = 'FINISHED_PROJECT',
  ReadyToArchive = 'READY_TO_ARCHIVE',
  ReadyToPublish = 'READY_TO_PUBLISH',
  Published = 'PUBLISHED',
}

export enum ProposalSubstatus {
  Draft = 'DRAFT',
  Rejected = 'REJECTED',
  Rework = 'REWORK',

  FdpgCheckInitialView = 'FDPG_CHECK_INITIAL_VIEW',
  FdpgCheckDepthCheck = 'FDPG_CHECK_DEPTH_CHECK',
  FdpgCheckEthicsCheck = 'FDPG_CHECK_ETHICS_CHECK',
  FdpgCheckDone = 'FDPG_CHECK_DONE',

  LocationCheckVotingInProgress = 'LOCATION_CHECK_VOTING_IN_PROGRESS',
  LocationCheckVotingDone = 'LOCATION_CHECK_VOTING_DONE',

  ContractingResearcherStep = 'CONTRACTING_RESEARCHER_STEP',
  ContractingLocationStep = 'CONTRACTING_LOCATION_STEP',
  ContractingDone = 'CONTRACTING_DONE',

  ExpectDataDeliverySelectDms = 'EXPECT_DATA_DELIVERY_SELECT_DMS',
  ExpectDataDeliveryWaitingForDmsResponse = 'EXPECT_DATA_DELIVERY_WAITING_FOR_DMS_RESPONSE',
  ExpectDataDeliveryDmsDenied = 'EXPECT_DATA_DELIVERY_DMS_DENIED',
  ExpectDataDeliveryEmptyDeliveries = 'EXPECT_DATA_DELIVERY_EMPTY_DELIVIERIES',
  ExpectDataDeliveryPending = 'EXPECT_DATA_DELIVERY_PENDING',
  ExpectDataDeliveryDone = 'EXPECT_DATA_DELIVERY_DONE',

  DataResearch = 'DATA_RESEARCH',
  DataCorrupt = 'DATA_CORRUPT',

  FinishedProject = 'FINISHED_PROJECT',
  ReadyToArchive = 'READY_TO_ARCHIVE',
  ReadyToPublish = 'READY_TO_PUBLISH',
  Published = 'PUBLISHED',
  Archived = 'ARCHIVED',
}

export enum ParticipantType {
  ProjectLeader = 'PROJECT_LEADER',
  AdditionalProjectLeader = 'ADDITIONAL_PROJECT_LEADER',
  DataReceiver = 'DATA_RECEIVER',
  BiosampleReceiver = 'BIOSAMPLE_RECEIVER',
  DataAndBiosampleReceiver = 'DATA_AND_BIOSAMPLE_RECEIVER',
}

export enum ParticipantRole {
  ParticipatingScientist = 'PARTICIPATING_SCIENTIST',
  Researcher = 'RESEARCHER',
  ResponsibleScientist = 'RESPONSIBLE_SCIENTIST',
}

export enum ProjectUserType {
  ApplicantAsPrivatePerson = 'APPLICANT_AS_PRIVATE_PERSON',
  OrganizationOfProjectResponsible = 'ORGANIZATION_OF_PROJECT_RESPONSIBLE',
}

export interface IResearcher extends WithIdAndIsDone {
  title: string
  firstName: string
  lastName: string
  affiliation: string
  email: string
}

export interface IResearcherIdentity extends IResearcher {
  isExisting: boolean
  isEmailVerified: boolean
  isRegistrationComplete: boolean
  participantType: ParticipantType
  participantRole: string
  username: string
  addedByFdpg?: boolean
  participantId?: string // This is used to identify the researcher in the proposal
}

export interface IInstitute extends WithIdAndIsDone {
  name?: string
  streetAddress?: string
  houseNumber?: string
  postalCode?: string
  city?: string
  country?: Countries
  email?: string
  miiLocation?: string
}

export interface IParticipantCategory extends WithIdAndIsDone {
  category: ParticipantType
}

export interface IParticipantRole extends WithIdAndIsDone {
  role: ParticipantRole
}

export interface IParticipant extends WithIdAndIsDone {
  researcher: IResearcher
  institute: IInstitute
  participantCategory: IParticipantCategory
  participantRole: IParticipantRole
  addedByFdpg?: boolean
}

export interface IApplicant {
  researcher: IResearcher
  institute: IInstitute
  participantCategory: IParticipantCategory
}

export interface IProjectResponsible {
  institute: IInstitute
  participantCategory: IParticipantCategory
  participantRole: IParticipantRole
  researcher: IResearcher
  projectResponsibility: IProjectResponsibility
}

export interface IProjectResponsibility extends WithIdAndIsDone {
  applicantIsProjectResponsible: boolean
}

export interface IProjectUser extends WithIdAndIsDone {
  projectUserType: ProjectUserType
}

export interface IGeneralProjectInformation extends WithIdAndIsDone {
  projectTitle: string
  desiredStartTime: string
  projectDuration: number | undefined
  projectFunding: string
  fundingReferenceNumber: string
  desiredStartTimeType: string | undefined
  keywords: string[]
}

export interface IProjectDetails extends WithIdAndIsDone {
  simpleProjectDescription: string
  department: Department[]
  scientificBackground: string
  hypothesisAndQuestionProjectGoals: string
  materialAndMethods: string
  executiveSummaryUac: string
  literature: string
  biometric: string
}

export interface IEthicVote extends WithIdAndIsDone {
  isDone: boolean
  isExisting: boolean
  ethicsCommittee: string
  ethicsVoteNumber: string
  voteFromDate: string
}

export interface IResourceAndRecontact extends WithIdAndIsDone {
  hasEnoughResources: boolean
  isRecontactingIntended: boolean
  suppSurveyReContacting: boolean
  suppSurveyReContactingText: string
  reContactIncidental: boolean
  reContactIncidentalText: string
  urgentIncidentalReContacting: boolean
  urgentIncidentalReContactingText: string
}

// Legacy DIfE display (PHASE1-RULES decision 2): read-only answers of old DIfE applications.
export interface IDifeSelectionOfCases {
  selectedCases: DifeSelectionOfCasesEntries[]
  otherExplanation?: string
}
export interface ISelectionOfCases extends WithIdAndIsDone {
  difeSelectionOfCases: IDifeSelectionOfCases
}

export interface IAppendix {
  name: string
  size: number
  path: string
}

export interface IPublication {
  _id?: string
  type: PublicationType
  description: string
  authors: string
}

export enum ProposalTypeOfUse {
  Distributed = 'DISTRIBUTED',
  Centralized = 'CENTRALIZED',
  Biosample = 'BIOSAMPLE',
}

// Legacy DIfE display (PHASE1-RULES decision 2): read-only answers of old DIfE applications.
export enum DIFEProposalTypeOfUse {
  DATA_SHIELD = 'DATA_SHIELD',
  EXTERNAL_SR = 'EXTERNAL_SR',
  INTERNAL_SR = 'INTERNAL_SR',
}

// Legacy DIfE display (PHASE1-RULES decision 2): read-only answers of old DIfE applications.
export enum DifeSelectionOfCasesEntries {
  EPIC_Potsdam_Full_Cohort = 'EPIC_Potsdam_Full_Cohort',
  EPIC_Potsdam_Sub_Cohort = 'EPIC_Potsdam_Sub_Cohort',
  EPIC_Potsdam_Case_Cohort = 'EPIC_Potsdam_Case_Cohort',
  EPIC_Potsdam_InterAct_Physical_Activity = 'EPIC_Potsdam_InterAct_Physical_Activity',
  Validation_Study_EPIC_Potsdam_Baseline = 'Validation_Study_EPIC_Potsdam_Baseline',
  EPIC_Long_term_study_BMBF_2010_2012 = 'EPIC_Long_term_study_BMBF_2010_2012',
  EPIC_Long_term_study_BMBF_2013 = 'EPIC_Long_term_study_BMBF_2013',
  EPIC_DZD_2014 = 'EPIC_DZD_2014',
  Other = 'Other',
}
export enum BiosampleType {
  FLUID = 'FLUID',
  TISSUE = 'TISSUE',
  DRIVATIVE = 'DRIVATIVE',
}

export enum BiosampleCode {
  SNOMED = 'SNOMED',
  SPREC = 'SPREC',
}
export interface IBiosample {
  _id?: string
  type?: BiosampleType
  typeDetails?: string
  count?: string
  parameter?: string
  requirements?: string
  optionalBiosample?: boolean
  sampleCode?: BiosampleCode[]
  [BiosampleCode.SNOMED]?: string
  [BiosampleCode.SPREC]?: string
  method?: string
  externalLabTransfer?: boolean
  externalLabTransferDetails?: string
}

export interface IFeasibility extends WithIdAndIsDone {
  id?: number
  details?: string
}

export interface IPropertyRights extends WithIdAndIsDone {
  options: string
}

export interface IPlannedPublication extends WithIdAndIsDone {
  noPublicationPlanned: boolean
  publications: IPublication[]
}

export interface IAddressees extends WithIdAndIsDone {
  desiredLocations: string[]
}

export interface ITypeOfUse extends WithIdAndIsDone {
  usage: ProposalTypeOfUse[]
  dataPrivacyExtra?: string
  targetFormat: string
  targetFormatOther: string
  // Legacy DIfE display (PHASE1-RULES decision 2)
  difeUsage: DIFEProposalTypeOfUse[]
  pseudonymizationInfo: PseudonymizationInfoOptions[]
  pseudonymizationInfoTexts: Record<PseudonymizationInfoOptions, string>
}

export interface IInformationOnRequestedBioSamples extends WithIdAndIsDone {
  noSampleRequired: boolean
  laboratoryResources: string
  biosamples: IBiosample[]
}

export interface IUserProject {
  generalProjectInformation: IGeneralProjectInformation
  feasibility: IFeasibility
  projectDetails: IProjectDetails
  ethicVote: IEthicVote
  resourceAndRecontact: IResourceAndRecontact
  propertyRights: IPropertyRights
  plannedPublication: IPlannedPublication
  addressees: IAddressees
  typeOfUse: ITypeOfUse
  informationOnRequestedBioSamples: IInformationOnRequestedBioSamples
  variableSelection?: IVariableSelectionData
  selectionOfCases: ISelectionOfCases
  cohorts: ICohort
}

export interface IRequestedData extends WithIdAndIsDone {
  patientInfo: string
  dataInfo: string
  desiredDataAmount?: number
  desiredControlDataAmount?: number
}

export interface IVariableSelectionData extends WithIdAndIsDone {
  // Legacy DIfE display (PHASE1-RULES decision 2)
  DIFE?: IDifeVariableSelectionData
}

// Legacy DIfE display (PHASE1-RULES decision 2): read-only answers of old DIfE applications.
export interface IDifeVariableSelectionData {
  typeOfUse?: DifeTypeOfUse
  typeOfUseExplanation?: string
}

export enum ProjectHistoryType {
  ProposalCreated = 'PROPOSAL_CREATING',
  ProposalFdpgCheck = 'PROPOSAL_FDPG_CHECK',
  ProposalRework = 'PROPOSAL_REWORK',
  ProposalRejected = 'PROPOSAL_REJECT',
  ProposalLocationCheck = 'PROPOSAL_LOCATION_CHECK',
  ProposalContracting = 'PROPOSAL_CONTRACTING',
  ProposalDataDelivery = 'PROPOSAL_DATA_DELIVERY',
  ProposalDataCorrupt = 'PROPOSAL_DATA_CORRUPT',
  ProposalDataResearch = 'PROPOSAL_DATA_RESEARCH',
  ProposalFinished = 'PROPOSAL_FINISHED',
  ProposalReadyToArchive = 'PROPOSAL_READY_TO_ARCHIVE',
  ProposalArchived = 'PROPOSAL_ARCHIVED',
  ProposalCopyAsInternalRegistration = 'PROPOSAL_COPY_AS_INTERNAL_REGISTRATION',

  DizVoteAccept = 'DIZ_VOTE_ACCEPT',
  DizVoteDecline = 'DIZ_VOTE_DECLINE',
  UacVoteAccept = 'UAC_VOTE_ACCEPT',
  UacVoteConditionalAccept = 'UAC_VOTE_CONDITIONAL_ACCEPT',
  UacVoteDecline = 'UAC_VOTE_DECLINE',
  UacConditionAccept = 'UAC_CONDITION_ACCEPT',
  UacConditionDecline = 'UAC_CONDITION_DECLINE',
  FdpgApprovedLocationRemoved = 'FDPG_APPROVED_LOCATION_REMOVED',
  ContractResearcherApproved = 'CONTRACT_RESEARCHER_APPROVED',
  ContractResearcherRejected = 'CONTRACT_RESEARCHER_REJECTED',
  ContractUacApproved = 'CONTRACT_UAC_APPROVED',
  ContractUacRejected = 'CONTRACT_UAC_REJECTED',
  ContractSystemRejected = 'CONTRACT_SYSTEM_REJECTED',
  ContractingSkipped = 'CONTRACTING_SKIPPED',
  FdpgLocationVoteReverted = 'FDPG_LOCATION_VOTE_REVERTED',
  LocationProjectComponentsChange = 'LOCATION_PROJECT_COMPONENTS_CHANGE',
  ParticipantAdded = 'PARTICIPANT_ADDED',
  ParticipantRemoved = 'PARTICIPANT_REMOVED',
  ParticipantUpdated = 'PARTICIPANT_UPDATED',

  /** Data Delivery */
  DmoRequest = 'DMO_REQUEST',
  DmoDeny = 'DMO_DENY',
  DmoAccept = 'DMO_ACCEPT',
  DataDeliveryStarted = 'DATA_DELIVERY_STARTED',
  DataDeliveryManualEntry = 'DATA_DELIVERY_MANUAL_ENTRY',
  DataDeliveryForwarded = 'DATA_DELIVERY_FORWARDED',
  DataDeliveryCanceled = 'DATA_DELIVERY_CANCELED',
  DataDeliveryConcluded = 'DATA_DELIVERY_CONCLUDED',

  // Misc
  ProjectAssigneChange = 'FDPG_PROJECT_ASSIGNEE_CHANGE',
}

export enum UploadFileType {
  Docx = 'DOCX',
  Pdf = 'PDF',
}

export enum ProjectStatusType {
  neutral = 'neutral',
  info = 'info',
  success = 'success',
  warning = 'warning',
}

export enum ProjectFetchingType {
  TO_CHECK = 'TO_CHECK',
  IN_WORK = 'IN_WORK',
}

export interface IUpload {
  fileName: string
  fileSize: number
  type: UploadType
  createdAt: string
  _id: string
}

export interface PanelType {
  type: CardType
  query: PanelQuery
  header: string
  isTable?: boolean
  hasClickAction?: boolean
  fullHeight?: boolean
}

export interface IProposalHistory {
  createdAt: string
  type: ProjectHistoryType
  proposalVersion: { minor: number; major: number }
  location?: string
  data?: Record<string, string | number>
}
interface IPublicationBase {
  title: string
  doi: string
  link: string
}
export interface IPublicationGet extends IPublicationBase {
  updatedAt: string
  createdAt: string
  _id: string
}

export interface IPublicationCreateAndUpdate extends IPublicationBase {}

interface IReportBase {
  content: string
  title: string
}
export interface IReportFile extends IUpload {
  downloadUrl: string
  mimetype: string
}
export interface IReportGet extends IReportBase {
  _id?: string
  createdAt?: string
  updatedAt?: string
  uploads: IReportFile[]
}

export interface IReportCreate extends IReportBase {
  files: File[]
}

export interface IReportUpdate extends IReportCreate {
  keepUploads: string[]
}

export interface IChecklistItem {
  isAnswered: boolean
  _id: string
  questionKey: string
  comment: string | null
  isMultiple: boolean
  options: { optionValue: string }[]
  answer: string[]
  sublist?: IChecklistItem[]
}

export interface IFdpgChecklist {
  isRegistrationLinkSent: boolean
  initialViewing: boolean
  depthCheck: boolean
  ethicsCheck: boolean
  checkListVerification: IChecklistItem[]
  fdpgInternalCheckNotes: string | null
  projectProperties: IChecklistItem[]
}

export type FdpgChecklistItemUpdateResponse =
  | IChecklistItem
  | { _id: 'isRegistrationLinkSent'; isRegistrationLinkSent: boolean }
  | { _id: 'initialViewing'; initialViewing: boolean }
  | { _id: 'depthCheck'; depthCheck: boolean }
  | { _id: 'ethicsCheck'; ethicsCheck: boolean }
  | { _id: 'fdpgInternalCheckNotes'; fdpgInternalCheckNotes: string | null }

export interface IsDoneDetail {
  path: string
  value: boolean
  _id: string
}
export interface IIsDoneOverview {
  fieldCount: number
  isDoneCount: number
  fields: IsDoneDetail[]
}

// The patient number a location gives for one ticked project component (FDPG-48 follow-up)
export interface IProjectComponentDataAmount {
  projectComponentId: string
  dataAmount: number
}

export interface IConditionalApproval {
  location: string
  isAccepted: boolean
  isContractSigned?: boolean
  dataAmount: number
  uploadId?: string
  conditionReasoning?: string
  // Ids of the project components the location ticked; absent for answers given before FDPG-48
  projectComponentIds?: string[]
  // Patient number per ticked project component; absent for answers given before the FDPG-48 follow-up
  projectComponentDataAmounts?: IProjectComponentDataAmount[]
  _id: string
  createdAt: Date
  reviewedAt?: string
  signedAt?: string
  isLate?: boolean
}

export interface IUacApproval {
  location: string
  dataAmount: number
  isContractSigned?: boolean
  // Ids of the project components the location ticked; absent for answers given before FDPG-48
  projectComponentIds?: string[]
  // Patient number per ticked project component; absent for answers given before the FDPG-48 follow-up
  projectComponentDataAmounts?: IProjectComponentDataAmount[]
  _id: string
  createdAt: Date
  signedAt?: string
  isLate?: boolean
}
export interface IAdditionalLocationProposalInformation {
  location: string
  legalBasis: boolean
  locationPublicationName?: string
}

export type IEditAdditionalLocationProposalInformation = Omit<IAdditionalLocationProposalInformation, 'location'>

export interface IDizDetails {
  _id?: string
  location: string
  localProjectIdentifier?: string
  documentationLinks: string
}

export enum LocationState {
  IsDizCheck = 'DIZ_CHECK',
  DizApproved = 'DIZ_APPROVED',
  DizConditionCheck = 'DIZ_CONDITION_CHECK',
  UacApproved = 'UAC_APPROVED',
  SignedContract = 'SIGNED_CONTRACT',
  SignedContractAndContractingDone = 'SIGNED_CONTRACT_AND_CONTRACTING_DONE',
  RequestedButExcluded = 'REQUESTED_BUT_EXCLUDED',
  NotRequested = 'NOT_REQUESTED',
  ConditionalApprovalDeclined = 'CONDITIONAL_APPROVAL_DECLINED',
  ResearcherRejectedContract = 'RESEARCHER_REJECTED_CONTRACT',
  ResearcherAcceptedContract = 'RESEARCHER_ACCEPTED_CONTRACT',
  ConditionalApprovalAccepted = 'CONDITIONAL_APPROVAL_ACCEPTED',
  ConditionalApprovalPending = 'CONDITIONAL_APPROVAL_PENDING',
}
export interface IOwner {
  id: string
  firstName: string
  lastName: string
  email: string
  username?: string
  miiLocation?: string
  role?: Role
}

// !!
// When adding something here:
// Make sure to modify the transformForm method
// src/utils/form-transform/index.ts
// !!
/** The part of an application that belongs to one configured data source (Phase 1, FDPG-7). */
export interface IConfiguredDataSourcePart {
  key: string
  /** The released form version the application started with. */
  formVersion: number
  /** Answers by field id (`IFormElement.fieldId`). */
  answers?: Record<string, unknown>
  /** The free-text answer of page 3; every configured data source asks for it. Absent while nothing is written. */
  variableText?: string
  /** Method B only: the variables chosen per wave (FDPG-32). Absent on other data sources and on old applications. */
  waveSelections?: IWaveSelection[]
  /** FDPG-26: the data holders the researcher asks. Absent means "All data holders", the default. */
  dataHolderIds?: string[]
  /** True once the researcher has opened the data source's tab of notes on page 2 (FDPG-6). */
  notesOpened?: boolean
}

/** The final-check statements confirmed at one hand-in (FDPG-6). Written by the API, never sent. */
export interface IFinalCheckConfirmation {
  /** The application version the hand-in created. */
  proposalVersion: IVersion
  /** The version of the shared guide page and statements shown on page 9; empty when none was released. */
  guideVersion?: number
  statements: { statementId: string; text: ILocalizedText }[]
  /** The statements of each chosen data source, from its form version (FDPG-6). Absent on older entries. */
  dataSources?: {
    key: string
    formVersion: number
    statements: { statementId: string; text: ILocalizedText }[]
  }[]
  confirmedAt: string
  confirmedBy: string
}

export interface IProposal {
  _id?: string
  applicant: IApplicant
  projectResponsible: IProjectResponsible
  projectUser: IProjectUser
  projectAbbreviation: string
  userProject: IUserProject
  requestedData: IRequestedData
  isLocked: boolean
  status?: ProposalStatus
  locationStatus?: LocationState
  createdAt?: string
  submittedAt?: string
  updatedAt?: string
  dueDateForStatus?: string
  history?: IProposalHistory[]
  numberOfRequestedLocations?: number
  numberOfApprovedLocations?: number
  numberOfSignedLocations?: number
  version?: IVersion
  owner: IOwner
  ownerId?: string
  ownerName?: string
  publications: IPublicationGet[]
  reports: IReportGet[]
  uploads?: IUpload[]
  contractAcceptedByResearcher: boolean
  contractRejectedByResearcher: boolean
  contractRejectedByResearcherReason?: string
  researcherSignedAt: string
  fdpgChecklist?: IFdpgChecklist
  isDoneOverview?: IIsDoneOverview
  openFdpgTasks: IOpenFdpgTask[]
  selectedDataSources: PlatformIdentifier[]
  /** Parts of configured data sources (Phase 1). Absent on MII and DIfE applications. */
  configuredDataSources?: IConfiguredDataSourcePart[]
  /** Final-check statements confirmed at each hand-in (FDPG-6). Absent on MII and DIfE applications. */
  finalCheckConfirmations?: IFinalCheckConfirmation[]
  registerInfo?: IRegisterInfo
  registerFormId?: string
  // The status FINISHED_PROJECT was entered from; sent to FDPG only.
  statusBeforeFinish?: ProposalStatus
  // LOCATION Tasks --->
  // The following arrays should be used as a flow.
  // One location should only be in one state at the same time
  openDizChecks: string[]
  dizApprovedLocations: string[]
  openDizConditionChecks: string[]
  uacApprovedLocations: string[]
  uacApprovedLocationsCount: number
  dizConditionApprovedLocations: string[]
  requestedButExcludedLocations: string[]
  requestedButExcludedLocationsCount: number
  signedContracts: string[]
  signedContractsCount: number
  signedContractsPendingCount: number

  // LOCATION Tasks <----
  additionalLocationInformation: IAdditionalLocationProposalInformation[]
  dizDetails: IDizDetails[]

  // Conditional and UAC approval are stored additionally to the "flow-arrays" and are persistent
  locationConditionDraft: IConditionalApproval[]
  conditionalApprovals: IConditionalApproval[]
  conditionalApprovalsCount: number
  uacApprovals: IUacApproval[]
  uacApprovalsCount: number
  totalPromisedDataAmount?: number
  totalContractedDataAmount?: number
  declineReasons: IDeclineReason[]
  fdpgCheckNotes?: string
  isParticipatingScientist?: boolean
  deadlines: Deadlines
  type: ProposalType
  dataDelivery?: IDataDelivery
  projectAssignee?: IProjectAssignee
  // Stored from LOCATION_CHECK on, derived from the types of use before (entries without _id)
  projectComponents?: IProjectComponent[]
  contractingSkipped: boolean
}

export interface IProjectComponent {
  _id?: string
  name: string
  crossedOut: boolean
}

export interface IProjectComponentUpdate {
  _id?: string
  name: string
  crossedOut?: boolean
}

export enum FdpgTaskType {
  // Multiple tasks of this type are possible to be open for one proposal:
  Comment = 'COMMENT',
  ConditionApproval = 'CONDITION_APPROVAL',

  // Only once:
  UacApprovalComplete = 'UAC_APPROVAL_COMPLETE',
  DataAmountReached = 'DATA_AMOUNT_REACHED',
  ContractComplete = 'CONTRACT_COMPLETE',
  DueDateReached = 'DUE_DATE_REACHED',
}

interface IOpenFdpgTask {
  _id: string
  type: FdpgTaskType
}

export type IProposalMarkConditionAcceptedReturnDto = Pick<
  IProposal,
  | 'uploads'
  | 'history'
  | 'numberOfApprovedLocations'
  | 'totalPromisedDataAmount'
  | 'openDizChecks'
  | 'dizApprovedLocations'
  | 'uacApprovedLocations'
  | 'requestedButExcludedLocations'
  | 'conditionalApprovals'
  | 'uacApprovals'
>

export interface IProposalDetail {
  _id: string
  createdAt: string
  updatedAt: string
  submittedAt: string
  dueDateForStatus?: string
  isLocked: boolean
  //Frontend only
  computedDueDate?: number

  projectAbbreviation: string
  projectTitle: string
  ownerId: string
  ownerName: string

  status: ProposalStatus
  substatus?: ProposalSubstatus // computed only for dashboard list view
  requestedLocationsCount: number
  openDizChecksCount: number
  dizApprovedCount: number
  uacApprovedCount: number
  approvedLocationsCount: number
  signedContractsCount: number
  requestedButExcludedCount: number
  desiredDataAmount: number
  totalPromisedDataAmount: number
  totalContractedDataAmount: number
  openFdpgTasks: IOpenFdpgTask[]
  locationState: LocationState
  contractAcceptedByResearcher: boolean
  contractRejectedByResearcher: boolean
  selectedDataSources: PlatformIdentifier[]
  type: ProposalType
  registerInfo?: {
    isInternalRegistration?: boolean
    originalProposalId?: string
  }
  projectAssignee?: IProjectAssignee
}

export interface IDeclineReason {
  type: DeclineType
  reason?: string
  location: string
  createdAt: Date
  isLate?: boolean
}

export enum DeclineType {
  DizApprove = 'DIZ_APPROVE',
  UacApprove = 'UAC_APPROVE',
  LocationSign = 'LOCATION_SIGN',
}

export interface IProposalCount {
  total?: number
  critical?: number
  high?: number
  medium?: number
  low?: number
}

export type IDataSource = {
  title: string
  description: string
  externalLink: string
  /** False for the retired built-in DIfE: only old applications hold it (FDPG-26). */
  offered?: boolean
}
export type IDataSourceDto = {
  [key in PlatformIdentifier]: IDataSource
}

export interface ISelectedCohort {
  _id?: string
  feasibilityQueryId?: number
  label?: string
  comment?: string
  uploadId?: string
  isManualUpload?: boolean
  numberOfPatients?: number
}
export interface ICohort extends WithIdAndIsDone {
  selectedCohorts: ISelectedCohort[]
  details?: string
}
export interface IAlertConfigGet {
  logoBase64: string
  message: string
  isVisible: boolean
}
export interface IRegisterInfo extends WithIdAndIsDone {
  isInternalRegistration: boolean
  originalProposalId: string
  // Register-specific fields
  projectUrl: string
  legalBasis: boolean
  projectCategory: string
  diagnoses: string[]
  procedures: string[]
  startTime: string
  locations: string[]
  syncStatus?: string
  lastSyncedAt?: string
  lastSyncError?: string
  syncRetryCount?: number
  acptPluginId?: string
}

export interface IDataDelivery {
  _id?: string
  dataManagementSite: string
  acceptance: DeliveryAcceptance
  deliveryInfos: IDeliveryInfo[]
  createdAt: string
  updatedAt: string
}

export interface IDeliveryInfo {
  _id?: string
  name: string
  deliveryDate: Date
  status: DeliveryInfoStatus
  subDeliveries: ISubDelivery[]
  lastSynced?: Date
  createdAt?: Date
  updatedAt?: Date
  manualEntry: boolean
  resultUrl?: string
  forwardedOnDate?: Date // forwarded or canceled date
  fetchedResultsOn?: Date
  dms: string
  deliveredLocationCount?: number // sent only to DIZ members
  locationCount?: number // sent only to DIZ members: rows that are not CANCELED
}

export interface ISubDelivery {
  _id?: string
  location: string
  status: SubDeliveryStatus
  createdAt?: Date
  updatedAt?: Date
}

export enum SubDeliveryStatus {
  PENDING = 'PENDING',
  DELIVERED = 'DELIVERED',
  ACCEPTED = 'ACCEPTED',
  CANCELED = 'CANCELED',
  REPEATED = 'REPEATED',
}

export enum DeliveryAcceptance {
  PENDING = 'PENDING',
  ACCEPTED = 'ACCEPTED',
  DENIED = 'DENIED',
}

export enum DeliveryInfoStatus {
  PENDING = 'PENDING',
  CANCELED = 'CANCELED',
  WAITING_FOR_DATA_SET = 'WAITING_FOR_DATA_SET',
  RESULTS_AVAILABLE = 'RESULTS_AVAILABLE',
  FETCHED_BY_RESEARCHER = 'FETCHED_BY_RESEARCHER',
}

export interface IProjectAssignee {
  userId: string
  firstName?: string
  lastName?: string
  email: string
}
export interface IProposalCountByStatus {
  critical: number
  high: number
  low: number
  medium: number
  total: number
}

export interface IProposalStatistics {
  panels: { [key in PanelQuery]?: IProposalCountByStatus }
  total?: number
}
