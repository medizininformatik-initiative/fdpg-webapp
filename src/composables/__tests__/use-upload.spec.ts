import { proposalStatisticsMock } from '@/mocks/proposal-counts.mock'
import { mockProposal } from '@/mocks/proposal.mock'
import { useProposalStore } from '@/stores/proposal/proposal.store'
import { BadRequestError } from '@/types/bad-request-error.enum'
import { UploadError } from '@/types/upload-error.enum'
import { DirectUpload, UseCaseUpload } from '@/types/upload.types'
import { createTestingPinia } from '@pinia/testing'
import { AxiosError } from 'axios'
import type { UploadFile, UploadRawFile } from 'element-plus'
import { setActivePinia } from 'pinia'
import type { MockedObject } from 'vitest'
import { ref } from 'vue'
import useUpload from '../use-upload'

// Keys whose texts have been published. The content-type refusal text is not in the locale files
// yet, so the composable has to fall back rather than show a key to the user.
const publishedTranslations = new Set<string>(['general.invalidMimetype', 'general.genericError'])

vi.mock('vue-i18n', () => ({
  useI18n: vi.fn().mockImplementation(() => ({
    t: vi.fn().mockImplementation((key: string) => key),
    te: vi.fn().mockImplementation((key: string) => publishedTranslations.has(key)),
    locale: {
      value: 'de-DE',
    },
  })),
}))

describe('UseNotifications', () => {
  let proposalStore: MockedObject<ReturnType<typeof useProposalStore>>
  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createTestingPinia())
    proposalStore = vi.mocked(useProposalStore())
    proposalStore.statistics = proposalStatisticsMock
    proposalStore.currentProposal = mockProposal
  })

  test.each([UseCaseUpload.ContractCondition, DirectUpload.EthicVote])(
    'check UseCaseUpload type',
    (uploadType: UseCaseUpload | DirectUpload) => {
      const proposalId = ref<string>(proposalStore.currentProposal?._id || '0')
      const mockFile = vi.mocked({
        name: 'a',
        status: 'ready',
        size: 10,
        uid: 10,
        raw: { ...new File(['a'], 'asdf'), uid: 10 } as UploadRawFile,
      } as UploadFile)
      const { uploadsForType, handleUploadFile } = useUpload(proposalId, [uploadType])
      expect(uploadsForType.value).toStrictEqual(
        proposalStore.currentProposal?.uploads?.filter((upload) => uploadType === upload.type),
      )
      handleUploadFile(mockFile)

      if (uploadType === DirectUpload.EthicVote) {
        expect(proposalStore.uploadFile).toBeCalledTimes(1)
      } else {
        expect(proposalStore.uploadFile).not.toBeCalled()
      }
    },
  )

  it('should handle removing files', async () => {
    const proposalId = ref<string>(proposalStore.currentProposal?._id || '0')

    const { handleRemoveFile } = useUpload(proposalId, [DirectUpload.EthicVote])
    const mockId = proposalStore.currentProposal?.uploads?.filter((upload) => DirectUpload.EthicVote === upload.type)[0]
      ._id
    handleRemoveFile(mockId as string)
    expect(proposalStore.removeUpload).toBeCalled()
  })

  it('should handle removing all files', async () => {
    const proposalId = ref<string>(proposalStore.currentProposal?._id || '0')

    const { handleRemoveAllOfType, uploadsForType } = useUpload(proposalId, [DirectUpload.EthicVote])

    const ids = uploadsForType.value.map((upload) => upload._id)

    await handleRemoveAllOfType()
    expect(proposalStore.removeUploads).toBeCalledWith(proposalId.value, ids)
  })

  it('should check the error handling in upload file function with mimetype error', async () => {
    const proposalId = ref<string>(proposalStore.currentProposal?._id || '0')
    const mockFile = vi.mocked({
      name: 'a',
      status: 'ready',
      size: 10,
      uid: 10,
      raw: { ...new File(['a'], 'asdf'), uid: 10 } as UploadRawFile,
    } as UploadFile)
    const errorCb = vi.fn()
    const { uploadsForType, handleUploadFile } = useUpload(proposalId, [DirectUpload.EthicVote], errorCb)
    const error = new AxiosError()
    error.response = {
      data: {
        errors: [{ code: BadRequestError.UploadMimetypeNotSupported }],
      },
    } as any
    vi.spyOn(proposalStore, 'uploadFile').mockRejectedValueOnce(error)

    expect(uploadsForType.value).toStrictEqual(
      proposalStore.currentProposal?.uploads?.filter((upload) => DirectUpload.EthicVote === upload.type),
    )
    await handleUploadFile(mockFile)
    expect(errorCb).toHaveBeenCalledWith('general.invalidMimetype')
  })

  it('should check the error handling in upload file function with mimetype error', async () => {
    const proposalId = ref<string>(proposalStore.currentProposal?._id || '0')
    const mockFile = vi.mocked({
      name: 'a',
      status: 'ready',
      size: 10,
      uid: 10,
      raw: { ...new File(['a'], 'asdf'), uid: 10 } as UploadRawFile,
    } as UploadFile)
    const errorCb = vi.fn()
    const { uploadsForType, handleUploadFile } = useUpload(proposalId, [DirectUpload.EthicVote], errorCb)
    const error = new Error('error')
    vi.spyOn(proposalStore, 'uploadFile').mockRejectedValueOnce(error)

    expect(uploadsForType.value).toStrictEqual(
      proposalStore.currentProposal?.uploads?.filter((upload) => DirectUpload.EthicVote === upload.type),
    )
    await handleUploadFile(mockFile)
    expect(errorCb).toBeCalledTimes(1)
    expect(errorCb).toHaveBeenCalledWith(undefined)
  })

  it('should check the error handling in remove file function', async () => {
    const proposalId = ref<string>(proposalStore.currentProposal?._id || '0')
    const errorCb = vi.fn()
    const { uploadsForType, handleRemoveFile } = useUpload(proposalId, [DirectUpload.EthicVote], errorCb)

    const error = new Error('error')

    vi.spyOn(proposalStore, 'removeUpload').mockRejectedValueOnce(error)

    expect(uploadsForType.value).toStrictEqual(
      proposalStore.currentProposal?.uploads?.filter((upload) => DirectUpload.EthicVote === upload.type),
    )

    const mockId = proposalStore.currentProposal?.uploads?.filter((upload) => DirectUpload.EthicVote === upload.type)[0]
      ._id
    await handleRemoveFile(mockId as string)
    expect(errorCb).toHaveBeenCalledTimes(1)
  })
  describe('refusals from the upload checks', () => {
    const uploadWithCode = async (code: string) => {
      const proposalId = ref<string>(proposalStore.currentProposal?._id || '0')
      const mockFile = vi.mocked({
        name: 'a',
        status: 'ready',
        size: 10,
        uid: 10,
        raw: { ...new File(['a'], 'asdf'), uid: 10 } as UploadRawFile,
      } as UploadFile)
      const errorCb = vi.fn()
      const upload = useUpload(proposalId, [DirectUpload.EthicVote], errorCb)

      const error = new AxiosError()
      error.response = { data: { errors: [{ code }] } } as any
      vi.spyOn(proposalStore, 'uploadFile').mockRejectedValueOnce(error)

      await upload.handleUploadFile(mockFile)
      return { errorCb, upload }
    }

    it('reports a refusal the user can read while the text is unpublished', async () => {
      const { errorCb } = await uploadWithCode(BadRequestError.UploadContentTypeMismatch)

      expect(errorCb).toHaveBeenCalledWith('general.genericError')
    })

    it('keeps the code so the caller can tell the refusals apart', async () => {
      const { upload } = await uploadWithCode(BadRequestError.UploadContentTypeMismatch)

      expect(upload.lastUploadErrorCode.value).toBe(BadRequestError.UploadContentTypeMismatch)
    })

    it('uses the published text where there is one', async () => {
      const { errorCb } = await uploadWithCode(BadRequestError.UploadMimetypeNotSupported)

      expect(errorCb).toHaveBeenCalledWith('general.invalidMimetype')
    })

    it('says nothing specific for a code that is not an upload refusal', async () => {
      const { errorCb, upload } = await uploadWithCode(BadRequestError.ProposalStatusNotSwitchable)

      expect(errorCb).toHaveBeenCalledWith(undefined)
      expect(upload.lastUploadErrorCode.value).toBeUndefined()
    })

    it.each([
      UploadError.VirusDetected,
      UploadError.VirusScannerUnavailable,
      UploadError.FileTooLarge,
      UploadError.InternalUploadError,
    ])('keeps the code of %s and reports it readably while its text is unpublished', async (code) => {
      const { errorCb, upload } = await uploadWithCode(code)

      expect(errorCb).toHaveBeenCalledWith('general.genericError')
      expect(upload.lastUploadErrorCode.value).toBe(code)
      expect(upload.isAppendixLoading.value).toBe(false)
    })

    it('does not add a refused file to the list of stored uploads', async () => {
      const before =
        proposalStore.currentProposal?.uploads?.filter((upload) => upload.type === DirectUpload.EthicVote).length ?? 0
      const { upload } = await uploadWithCode(UploadError.VirusDetected)

      expect(upload.uploadsForType.value).toHaveLength(before)
    })
  })
})
