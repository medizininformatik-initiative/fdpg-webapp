import type { DeepPartial } from '@/types/deep-partial.type'
import type { IFdpgOidcProfile } from '@/types/oidc.types'
import {
  ProposalTypeOfUse,
  type IFdpgChecklist,
  type IOwner,
  type IProposal,
  type IRegisterInfo,
  type IRequestedData,
} from '@/types/proposal.types'
import type { IVersion } from '@/types/version.interface'
import { transformEmptyStringToUndefined } from '../empty-string.util'
import {
  transformApplicant,
  transformParticipants,
  transformProjectResponsible,
  transformProjectUser,
} from './participant-applicant-transform.util'
import { transformUserProject } from './transform-user-project.util'

const transformRequestedData = (requestedData?: DeepPartial<IRequestedData>): DeepPartial<IRequestedData> => {
  return {
    _id: requestedData?._id,
    isDone: requestedData?.isDone ?? false,
    patientInfo: transformEmptyStringToUndefined(requestedData?.patientInfo),
    dataInfo: transformEmptyStringToUndefined(requestedData?.dataInfo),
    desiredDataAmount: requestedData?.desiredDataAmount,
    desiredControlDataAmount: requestedData?.desiredControlDataAmount,
  }
}

const transformVersion = (version?: DeepPartial<IVersion>): DeepPartial<IVersion> => {
  return {
    mayor: version?.mayor ?? 0,
    minor: version?.minor ?? 1,
  }
}

const transformOwner = (owner?: DeepPartial<IOwner>): DeepPartial<IOwner> => {
  return {
    id: owner?.id,
    firstName: owner?.firstName,
    lastName: owner?.lastName,
    email: owner?.email,
    username: owner?.username,
    miiLocation: owner?.miiLocation,
    role: owner?.role,
  }
}

const transformRegisterInfo = (registerInfo?: DeepPartial<IRegisterInfo>): DeepPartial<IRegisterInfo> => {
  return {
    _id: registerInfo?._id,
    isDone: registerInfo?.isDone ?? false,
    isInternalRegistration: registerInfo?.isInternalRegistration ?? false,
    originalProposalId: transformEmptyStringToUndefined(registerInfo?.originalProposalId),
    projectUrl: transformEmptyStringToUndefined(registerInfo?.projectUrl),
    legalBasis: registerInfo?.legalBasis ?? false,
    projectCategory: transformEmptyStringToUndefined(registerInfo?.projectCategory),
    diagnoses: registerInfo?.diagnoses?.map(transformEmptyStringToUndefined) ?? [],
    procedures: registerInfo?.procedures?.map(transformEmptyStringToUndefined) ?? [],
    syncStatus: registerInfo?.syncStatus,
    lastSyncedAt: registerInfo?.lastSyncedAt,
    lastSyncError: registerInfo?.lastSyncError,
    syncRetryCount: registerInfo?.syncRetryCount,
    acptPluginId: registerInfo?.acptPluginId,
    startTime: registerInfo?.startTime,
    locations: registerInfo?.locations,
  }
}

const transformChecklist = (
  usage: (ProposalTypeOfUse | undefined)[] | undefined,
  checklist: DeepPartial<IFdpgChecklist> | undefined,
): DeepPartial<IFdpgChecklist> => {
  if (!checklist) {
    return {
      isRegistrationLinkSent: false,
      initialViewing: false,
      depthCheck: false,
      ethicsCheck: false,
      checkListVerification: [],
      fdpgInternalCheckNotes: '',
      projectProperties: [],
    }
  }
  if (usage && usage.some((item) => item === ProposalTypeOfUse.Distributed)) {
    return checklist
  } else {
    return {
      ...checklist,
      checkListVerification: checklist.checkListVerification
        ? checklist.checkListVerification?.filter(
            (item) => item?.questionKey !== 'exampleScriptsAttached' && item?.questionKey !== 'distributedAnalysis',
          )
        : [],
    }
  }
}

export const transformForm = (
  form?: DeepPartial<IProposal>,
  transformToApi?: boolean,
  fdpgUser?: IFdpgOidcProfile,
): DeepPartial<IProposal> => {
  return {
    _id: form?._id,
    projectAbbreviation: form?.projectAbbreviation,
    participants: transformParticipants(form?.participants),
    applicant: transformApplicant(form?.applicant, fdpgUser),
    projectResponsible: transformProjectResponsible(form?.projectResponsible, transformToApi),
    projectUser: transformProjectUser(form?.projectUser),
    userProject: transformUserProject(form?.userProject, transformToApi),
    requestedData: transformRequestedData(form?.requestedData),
    // Don't send uploads when saving to API - they are managed separately via upload api
    uploads: transformToApi ? undefined : form?.uploads,
    isLocked: form?.isLocked,
    status: form?.status,
    locationStatus: form?.locationStatus,
    createdAt: form?.createdAt,
    submittedAt: form?.submittedAt,
    updatedAt: form?.updatedAt,
    dueDateForStatus: form?.dueDateForStatus,
    history: form?.history ?? [],
    numberOfRequestedLocations: form?.numberOfRequestedLocations,
    numberOfApprovedLocations: form?.numberOfApprovedLocations,
    numberOfSignedLocations: form?.numberOfSignedLocations,
    contractAcceptedByResearcher: form?.contractAcceptedByResearcher,
    contractRejectedByResearcher: form?.contractRejectedByResearcher,
    contractRejectedByResearcherReason: form?.contractRejectedByResearcherReason,
    researcherSignedAt: form?.researcherSignedAt,
    owner: transformOwner(form?.owner),
    ownerId: form?.ownerId,
    ownerName: form?.ownerName,
    publications: form?.publications ?? [],
    fdpgChecklist: transformChecklist(form?.userProject?.typeOfUse?.usage, form?.fdpgChecklist),
    openFdpgTasks: form?.openFdpgTasks ?? [],
    isDoneOverview: form?.isDoneOverview ?? {},
    openDizChecks: form?.openDizChecks ?? [],
    dizApprovedLocations: form?.dizApprovedLocations ?? [],
    dizConditionApprovedLocations: form?.dizConditionApprovedLocations ?? [],
    uacApprovedLocations: form?.uacApprovedLocations ?? [],
    requestedButExcludedLocations: form?.requestedButExcludedLocations ?? [],
    signedContracts: form?.signedContracts ?? [],
    locationConditionDraft: form?.locationConditionDraft ?? [],
    conditionalApprovals: form?.conditionalApprovals ?? [],
    uacApprovals: form?.uacApprovals ?? [],
    totalPromisedDataAmount: form?.totalPromisedDataAmount,
    totalContractedDataAmount: form?.totalContractedDataAmount,
    declineReasons: form?.declineReasons ?? [],
    version: transformVersion(form?.version),
    fdpgCheckNotes: form?.fdpgCheckNotes,
    additionalLocationInformation: form?.additionalLocationInformation ?? [],
    isParticipatingScientist: form?.isParticipatingScientist,
    deadlines: form?.deadlines ?? {},
    signedContractsCount: form?.signedContractsCount,
    signedContractsPendingCount: form?.signedContractsPendingCount,
    uacApprovedLocationsCount: form?.uacApprovedLocationsCount,
    requestedButExcludedLocationsCount: form?.requestedButExcludedLocationsCount,
    conditionalApprovalsCount: form?.conditionalApprovalsCount,
    uacApprovalsCount: form?.uacApprovalsCount,
    selectedDataSources: form?.selectedDataSources ?? [],
    // Absent on MII and DIfE applications, so nothing is sent for them.
    configuredDataSources: form?.configuredDataSources,
    dizDetails: form?.dizDetails ?? [],
    type: form?.type,
    registerInfo: transformRegisterInfo(form?.registerInfo),
    registerFormId: form?.registerFormId,
    statusBeforeFinish: form?.statusBeforeFinish,
    // Read-only here: only PUT /proposals/:id/project-components changes the list
    projectComponents: transformToApi ? undefined : form?.projectComponents,
    // Read-only here: the API stores it at each hand-in of a configured application (FDPG-6)
    finalCheckConfirmations: transformToApi ? undefined : form?.finalCheckConfirmations,
    dataDelivery: form?.dataDelivery,
    projectAssignee: form?.projectAssignee,
    contractingSkipped: form?.contractingSkipped,
  }
}
