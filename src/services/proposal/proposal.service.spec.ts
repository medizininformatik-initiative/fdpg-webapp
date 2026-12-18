import { PanelQuery } from './../../types/sort-filter.types'
import { ApiClient } from '@/httpClients/api/api.client'
import type { AxiosInstance } from 'axios'
import { ProposalService } from './proposal.service'
import { useProposalStore } from '@/stores/proposal/proposal.store'
import { createTestingPinia } from '@pinia/testing'
import { setActivePinia } from 'pinia'
import type {
  IDataSource,
  IFdpgChecklist,
  IPublicationCreateAndUpdate,
  IReportCreate,
  IReportUpdate,
} from '@/types/proposal.types'
import { ProposalStatus } from '@/types/proposal.types'
import type { IDeclineUacApproval, IUacApproval } from '@/types/uac-approval.types'
import type { DizApprovalDecision } from '@/types/diz-approval.types'
import type { IDeclineContract, ISignContract } from '@/types/sign-contract.types'
import { DirectUpload } from '@/types/upload.types'
import { beforeEach, describe, expect, it, vi, type MockedObject } from 'vitest'
import { DueDateEnum } from '@/types/due-date.enum'
import { PlatformIdentifier } from '@/types/platform-identifier.enum'

vi.mock('@/httpClients/api/api.client')

const mockGetAllResponse = {
  data: 'Hello World',
}

describe('ProposalService', () => {
  setActivePinia(createTestingPinia())
  let proposalStore: MockedObject<ReturnType<typeof useProposalStore>>

  let service: ProposalService
  let apiClient: MockedObject<AxiosInstance>
  const basePath = '/proposals'

  beforeEach(() => {
    apiClient = new ApiClient().client as MockedObject<AxiosInstance>
    vi.clearAllMocks()
    service = new ProposalService()
    proposalStore = vi.mocked(useProposalStore())
  })

  describe('GetAll', () => {
    it('should call the api client to get all proposal queries of the user', async () => {
      apiClient.get.mockResolvedValueOnce(mockGetAllResponse)
      const panelQuery = PanelQuery.Archived
      const response = await service.getAll({ panelQuery })
      expect(apiClient.get).toHaveBeenCalledWith(basePath, {
        params: { order: undefined, sortBy: undefined, panelQuery },
      })
      expect(response).toEqual(mockGetAllResponse.data)
    })
  })

  it('should call the api client to get proposal', async () => {
    apiClient.get.mockResolvedValueOnce(mockGetAllResponse)
    const proposalId = 'proposalId'
    const response = await service.get(proposalId)
    expect(apiClient.get).toHaveBeenCalledWith(`${basePath}/${proposalId}`)
    expect(response).toEqual(mockGetAllResponse.data)
  })

  it('should call the api client to create proposal', async () => {
    apiClient.post.mockResolvedValueOnce(mockGetAllResponse)
    const response = await service.create({ ...proposalStore.currentProposal })
    expect(apiClient.post).toHaveBeenCalledWith(`${basePath}`, { ...proposalStore.currentProposal })
    expect(response).toEqual(mockGetAllResponse.data)
  })

  it('should call the api client to create proposal with selected data sources', async () => {
    apiClient.post.mockResolvedValueOnce(mockGetAllResponse)
    const selectedDataSources: IDataSource[] = [
      {
        _id: 'source1',
        tag: PlatformIdentifier.LegacyDife,
        title: 'proposal.dife_title',
        description: 'proposal.dife_description',
        externalLink: 'proposal.dife_link',
      },
    ]

    const proposalWithDataSources = {
      ...proposalStore.currentProposal,
      selectedDataSources,
    }

    const response = await service.create(proposalWithDataSources)
    expect(apiClient.post).toHaveBeenCalledWith(`${basePath}`, proposalWithDataSources)
    expect(response).toEqual(mockGetAllResponse.data)
  })

  it('should call the api client to update proposal', async () => {
    apiClient.put.mockResolvedValueOnce(mockGetAllResponse)
    const proposalId = 'proposalId'
    const response = await service.update(proposalId, { ...proposalStore.currentProposal })
    expect(apiClient.put).toHaveBeenCalledWith(`${basePath}/${proposalId}`, { ...proposalStore.currentProposal })
    expect(response).toEqual(mockGetAllResponse.data)
  })

  it('should call the api client to update proposal with selected data sources', async () => {
    apiClient.put.mockResolvedValueOnce(mockGetAllResponse)
    const proposalId = 'proposalId'
    const selectedDataSources: IDataSource[] = [
      {
        _id: 'source1',
        tag: PlatformIdentifier.LegacyDife,
        title: 'proposal.dife_title',
        description: 'proposal.dife_description',
        externalLink: 'proposal.dife_link',
      },
      {
        _id: 'source2',
        tag: PlatformIdentifier.Mii,
        title: 'proposal.mii_title',
        description: 'proposal.mii_description',
        externalLink: 'proposal.mii_link',
      },
    ]

    const proposalWithDataSources = {
      ...proposalStore.currentProposal,
      selectedDataSources,
    }

    const response = await service.update(proposalId, proposalWithDataSources)
    expect(apiClient.put).toHaveBeenCalledWith(`${basePath}/${proposalId}`, proposalWithDataSources)
    expect(response).toEqual(mockGetAllResponse.data)
  })

  it('should call the api client to update status proposal', async () => {
    apiClient.put.mockResolvedValueOnce(mockGetAllResponse)
    const proposalId = 'proposalId'
    const status = ProposalStatus.Archived
    const response = await service.updateStatus(proposalId, status)
    expect(apiClient.put).toHaveBeenCalledWith(`${basePath}/${proposalId}/status`, { value: status })
    expect(response).toEqual(mockGetAllResponse.data)
  })

  it('should call the api client to update locking status proposal', async () => {
    apiClient.put.mockResolvedValueOnce(mockGetAllResponse)
    const proposalId = 'proposalId'
    const lockingState = true
    const response = await service.updateLockingState(proposalId, lockingState)
    expect(apiClient.put).toHaveBeenCalledWith(`${basePath}/${proposalId}/isLocked`, { value: lockingState })
    expect(response).toEqual(mockGetAllResponse.data)
  })

  it('should call the api client to set uac vote in proposal, decline version', async () => {
    apiClient.post.mockResolvedValueOnce(undefined)
    const UACDecline = { value: false, declineReason: 'string' } as IDeclineUacApproval
    const proposalId = 'proposalId'
    await service.setUacVote(proposalId, UACDecline)
    const formData = new FormData()
    formData.append('value', UACDecline.value.toString())
    formData.append('declineReason', UACDecline.declineReason)
    expect(apiClient.post).toHaveBeenCalledWith(`${basePath}/${proposalId}/uacApproval`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
  })

  it('should call the api client to set uac vote in proposal, accept version', async () => {
    apiClient.post.mockResolvedValueOnce(undefined)
    const UACAccept = {
      value: true,
      dataAmount: 1,
      file: new File([new Blob(['1'], { type: 'image/png' })], 'test.png'),
    } as unknown as IUacApproval
    const proposalId = 'proposalId'
    await service.setUacVote(proposalId, UACAccept)
    const formData = new FormData()
    formData.append('value', UACAccept.value.toString())
    formData.append('file', UACAccept.file as Blob)
    expect(apiClient.post).toHaveBeenCalledWith(`${basePath}/${proposalId}/uacApproval`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
  })

  it('should call the api client to mark uac condition as accepted in proposal', async () => {
    apiClient.put.mockResolvedValueOnce(mockGetAllResponse)
    const proposalId = 'proposalId'
    const conditionId = 'conditionId'
    const value = true
    const response = await service.markUacConditionAsAccepted(proposalId, conditionId, value)
    expect(apiClient.put).toHaveBeenCalledWith(`${basePath}/${proposalId}/uacApproval/${conditionId}/isAccepted`, {
      value,
    })
    expect(response).toEqual(mockGetAllResponse.data)
  })

  it('should call the api client to set diz approval in proposal', async () => {
    apiClient.post.mockResolvedValueOnce(undefined)
    const proposalId = 'proposalId'
    const decision = { value: true } as DizApprovalDecision
    await service.setDizApproval(proposalId, decision)
    expect(apiClient.post).toHaveBeenCalledWith(`${basePath}/${proposalId}/dizApproval`, decision)
  })

  it('should call the api client to sign contract in proposal, decline version', async () => {
    apiClient.post.mockResolvedValueOnce(mockGetAllResponse)
    const proposalId = 'proposalId'
    const decision = {
      value: false,
      declineReason: 'string',
    } as IDeclineContract
    const formData = new FormData()
    formData.append('value', decision.value.toString())
    formData.append('declineReason', decision.declineReason)
    const response = await service.signContract(proposalId, decision)
    expect(apiClient.post).toHaveBeenCalledWith(`${basePath}/${proposalId}/signContract`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
    expect(response).toEqual(mockGetAllResponse.data)
  })

  it('should call the api client to sign contract in proposal, accept version', async () => {
    apiClient.post.mockResolvedValueOnce(mockGetAllResponse)
    const proposalId = 'proposalId'
    const decision = {
      value: true,
      file: new File([new Blob(['1'], { type: 'image/png' })], 'test.png'),
    } as unknown as ISignContract
    const formData = new FormData()
    formData.append('value', decision.value.toString())
    formData.append('file', decision.file as Blob)
    const response = await service.signContract(proposalId, decision)
    expect(apiClient.post).toHaveBeenCalledWith(`${basePath}/${proposalId}/signContract`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
    expect(response).toEqual(mockGetAllResponse.data)
  })

  it('should call the api client to init contracting in proposal', async () => {
    apiClient.put.mockResolvedValueOnce(mockGetAllResponse)
    const proposalId = 'proposalId'
    const file = new File([new Blob(['1'], { type: 'image/png' })], 'test.png')
    const formData = new FormData()
    const locations = ['MRI', 'KC'] as string[]
    formData.append('file', file as Blob)
    formData.append('locations', JSON.stringify(locations))
    const response = await service.initContracting(proposalId, file, locations)
    expect(apiClient.put).toHaveBeenCalledWith(`${basePath}/${proposalId}/init-contracting`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
    expect(response).toEqual(mockGetAllResponse.data)
  })

  it('should call the api client to upload file in proposal', async () => {
    apiClient.post.mockResolvedValueOnce(mockGetAllResponse)
    const proposalId = 'proposalId'
    const type = DirectUpload.EthicVote
    const file = new File([new Blob(['1'], { type: 'image/png' })], 'test.png')
    const formData = new FormData()
    formData.append('file', file)
    formData.append('type', type)
    const response = await service.uploadFile(proposalId, file, type)
    expect(apiClient.post).toHaveBeenCalledWith(`${basePath}/${proposalId}/upload`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
    expect(response).toEqual(mockGetAllResponse.data)
  })

  it('should call the api client to remove file from proposal', async () => {
    apiClient.delete.mockResolvedValueOnce(mockGetAllResponse)
    const proposalId = 'proposalId'
    const uploadId = 'uploadId'
    const response = await service.removeFile(proposalId, uploadId)
    expect(apiClient.delete).toHaveBeenCalledWith(`${basePath}/${proposalId}/upload/${uploadId}`)
    expect(response).toEqual(mockGetAllResponse)
  })

  it('should call the api client to get download url from proposal', async () => {
    apiClient.get.mockResolvedValueOnce(mockGetAllResponse)
    const proposalId = 'proposalId'
    const uploadId = 'uploadId'
    const response = await service.getDownloadUrl(proposalId, uploadId)
    expect(apiClient.get).toHaveBeenCalledWith(`${basePath}/${proposalId}/upload/${uploadId}`)
    expect(response).toEqual(mockGetAllResponse.data)
  })

  it('should call the api client to get research info from proposal', async () => {
    apiClient.get.mockResolvedValueOnce(mockGetAllResponse)
    const proposalId = 'proposalId'
    const response = await service.getResearcherInfo(proposalId)
    expect(apiClient.get).toHaveBeenCalledWith(`${basePath}/${proposalId}/researcherInfo`)
    expect(response).toEqual(mockGetAllResponse.data)
  })

  it('should call the api client to delete proposal', async () => {
    apiClient.delete.mockResolvedValueOnce(mockGetAllResponse)
    const proposalId = 'proposalId'
    const response = await service.delete(proposalId)
    expect(apiClient.delete).toHaveBeenCalledWith(`${basePath}/${proposalId}`)
    expect(response).toEqual(mockGetAllResponse.data)
  })

  it('should call the api client to duplicate proposal', async () => {
    apiClient.post.mockResolvedValueOnce(mockGetAllResponse)
    const proposalId = 'proposalId'
    const response = await service.duplicate(proposalId)
    expect(apiClient.post).toHaveBeenCalledWith(`${basePath}/${proposalId}/duplicate`)
    expect(response).toEqual(mockGetAllResponse.data)
  })

  it('should call the api client to check being unique proposal', async () => {
    apiClient.post.mockResolvedValueOnce(mockGetAllResponse)
    const proposalId = 'proposalId'
    const projectAbbreviation = 'projectAbbr'
    const response = await service.checkUnique(projectAbbreviation, proposalId)
    expect(apiClient.post).toHaveBeenCalledWith(
      `${basePath}/is-unique`,
      { projectAbbreviation },
      { params: { id: proposalId } },
    )
    expect(response).toEqual(mockGetAllResponse.data)
  })

  it('should call the api client to update fdpg checklist proposal', async () => {
    const mockResponse = {
      data: {
        checkListVerification: [],
        projectProperties: [],
        isRegistrationLinkSent: true,
        initialViewing: true,
        depthCheck: true,
        ethicsCheck: true,
        fdpgInternalCheckNotes: '',
      },
    }
    apiClient.put.mockResolvedValueOnce(mockResponse)
    const proposalId = 'proposalId'
    const checklist: Partial<IFdpgChecklist> = {
      isRegistrationLinkSent: true,
      initialViewing: true,
      depthCheck: true,
      ethicsCheck: true,
    }
    const response = await service.updateFdpgChecklist(proposalId, checklist)
    expect(apiClient.put).toHaveBeenCalledWith(`${basePath}/${proposalId}/fdpg-checklist`, checklist)
    expect(response).toEqual(mockResponse.data)
  })

  it('should call the api client to mark section as done proposal', async () => {
    apiClient.put.mockResolvedValueOnce(undefined)
    const proposalId = 'proposalId'
    const sectionId = 'sectionId'
    const value = true
    await service.markSectionAsDone(proposalId, sectionId, value)
    expect(apiClient.put).toHaveBeenCalledWith(`${basePath}/${proposalId}/${sectionId}/isDone`, { value })
  })

  it('should call the api client to create publication for proposal', async () => {
    apiClient.post.mockResolvedValueOnce(mockGetAllResponse)
    const proposalId = 'proposalId'
    const publication = {
      title: 'string',
      doi: 'string',
      link: 'string',
    } as IPublicationCreateAndUpdate
    const response = await service.createPublication(proposalId, publication)
    expect(apiClient.post).toHaveBeenCalledWith(`${basePath}/${proposalId}/publications`, publication)
    expect(response).toEqual(mockGetAllResponse.data)
  })

  it('should call the api client to delete publication from proposal', async () => {
    apiClient.delete.mockResolvedValueOnce(undefined)
    const proposalId = 'proposalId'
    const publicationId = 'publicationId'
    await service.deletePublication(proposalId, publicationId)
    expect(apiClient.delete).toHaveBeenCalledWith(`${basePath}/${proposalId}/publications/${publicationId}`)
  })

  it('should call the api client to update publication in proposal', async () => {
    apiClient.put.mockResolvedValueOnce(mockGetAllResponse)
    const proposalId = 'proposalId'
    const publication = {
      title: 'string',
      doi: 'string',
      link: 'string',
    } as IPublicationCreateAndUpdate
    const publicationId = 'publicationId'
    const response = await service.updatePublication(proposalId, publicationId, publication)
    expect(apiClient.put).toHaveBeenCalledWith(`${basePath}/${proposalId}/publications/${publicationId}`, publication)
    expect(response).toEqual(mockGetAllResponse.data)
  })

  it('should call the api client to create report for proposal', async () => {
    apiClient.post.mockResolvedValueOnce(mockGetAllResponse)
    const proposalId = 'proposalId'
    const form = new FormData()

    const report = {
      _id: 'string',
      createdAt: 'string',
      updatedAt: 'string',
      uploads: [],
      files: [new Blob(['1'])],
    } as unknown as IReportCreate
    report.files.forEach((file) => {
      form.append('files', file as Blob)
    })
    form.append('content', report.content)
    form.append('title', report.title)
    const response = await service.createReport(proposalId, report)
    expect(apiClient.post).toHaveBeenCalledWith(`${basePath}/${proposalId}/reports`, form, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
    expect(response).toEqual(mockGetAllResponse.data)
  })

  it('should call the api client to delete report from proposal', async () => {
    apiClient.delete.mockResolvedValueOnce(undefined)
    const proposalId = 'proposalId'
    const reportId = 'reportId'
    await service.deleteReport(proposalId, reportId)
    expect(apiClient.delete).toHaveBeenCalledWith(`${basePath}/${proposalId}/reports/${reportId}`)
  })

  it('should call the api client to update report in proposal', async () => {
    apiClient.put.mockResolvedValueOnce(mockGetAllResponse)
    const proposalId = 'proposalId'
    const form = new FormData()

    const report = {
      _id: 'string',
      createdAt: 'string',
      updatedAt: 'string',
      uploads: [],
      files: [new Blob(['1'])],
      keepUploads: [],
    } as unknown as IReportUpdate
    const reportId = 'reportId'
    report.files.forEach((file) => {
      form.append('files', file as Blob)
    })
    form.append('content', report.content)
    form.append('title', report.title)
    form.append('keepUploads', report.keepUploads.join(','))

    const response = await service.updateReport(proposalId, reportId, report)
    expect(apiClient.put).toHaveBeenCalledWith(`${basePath}/${proposalId}/reports/${reportId}`, form, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
    expect(response).toEqual(mockGetAllResponse.data)
  })

  it('should call the api client to get reports for proposal', async () => {
    apiClient.get.mockResolvedValueOnce(mockGetAllResponse)
    const proposalId = 'proposalId'
    const response = await service.getReports(proposalId)
    expect(apiClient.get).toHaveBeenCalledWith(`${basePath}/${proposalId}/reports`)
    expect(response).toEqual(mockGetAllResponse.data)
  })

  it('should call the api client to get report content of proposal', async () => {
    apiClient.get.mockResolvedValueOnce(mockGetAllResponse)
    const proposalId = 'proposalId'
    const reportId = 'reportId'
    const response = await service.getReportContent(proposalId, reportId)
    expect(apiClient.get).toHaveBeenCalledWith(`${basePath}/${proposalId}/reports/${reportId}/content`)
    expect(response).toEqual(mockGetAllResponse.data)
  })

  it('should call the api client to set fdpg check notes in proposal', async () => {
    apiClient.put.mockResolvedValueOnce(undefined)
    const proposalId = 'proposalId'
    const text = 'text'
    await service.updateFdpgCheckNotes(proposalId, text)
    expect(apiClient.put).toHaveBeenCalledWith(`${basePath}/${proposalId}/fdpgCheckNotes`, { value: text })
  })

  it('should call the api client to set fdpg check notes in proposal', async () => {
    apiClient.get.mockResolvedValueOnce(mockGetAllResponse)
    const proposalId = 'proposalId'
    const response = await service.getProposalPdfFile(proposalId)
    expect(apiClient.get).toHaveBeenCalledWith(`${basePath}/${proposalId}/proposalPdfFile`, {
      responseType: 'arraybuffer',
    })
    expect(response).toEqual(mockGetAllResponse.data)
  })

  it('should call the api client to update deadlines in proposal', async () => {
    apiClient.put.mockResolvedValueOnce(mockGetAllResponse)
    const proposalId = 'proposalId'
    const newDeadlines = {
      [DueDateEnum.DUE_DAYS_FDPG_CHECK]: '2024-03-20T08:00:00.000Z',
      [DueDateEnum.DUE_DAYS_LOCATION_CHECK]: '2024-03-25T08:00:00.000Z',
      [DueDateEnum.DUE_DAYS_LOCATION_CONTRACTING]: '2024-03-30T08:00:00.000Z',
      [DueDateEnum.DUE_DAYS_EXPECT_DATA_DELIVERY]: '2024-04-05T08:00:00.000Z',
      [DueDateEnum.DUE_DAYS_DATA_CORRUPT]: '2024-04-10T08:00:00.000Z',
      [DueDateEnum.DUE_DAYS_FINISHED_PROJECT]: '2024-04-15T08:00:00.000Z',
    }
    await service.updateDeadlines(proposalId, newDeadlines)
    expect(apiClient.put).toHaveBeenCalledWith(`${basePath}/${proposalId}/deadlines`, newDeadlines)
  })

  it('should call the api client to replace the project components', async () => {
    apiClient.put.mockResolvedValueOnce(undefined)
    const projectComponents = [{ _id: 'component-a', name: 'Alpha', crossedOut: false }, { name: 'New' }]

    await service.updateProjectComponents('proposalId', projectComponents)

    expect(apiClient.put).toHaveBeenCalledWith(`${basePath}/proposalId/project-components`, { projectComponents })
  })

  it('should call the api client to change the project components of the location', async () => {
    apiClient.put.mockResolvedValueOnce(undefined)
    const projectComponentDataAmounts = [{ projectComponentId: 'component-a', dataAmount: 5 }]

    await service.setLocationProjectComponents('proposalId', projectComponentDataAmounts)

    expect(apiClient.put).toHaveBeenCalledWith(`${basePath}/proposalId/location-project-components`, {
      projectComponentDataAmounts,
    })
  })
})
