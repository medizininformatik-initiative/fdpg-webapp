import { useProposalStore } from '@/stores/proposal/proposal.store'
import type { IUpload } from '@/types/proposal.types'
import type { UploadType } from '@/types/upload.types'
import { DirectUpload } from '@/types/upload.types'
import { getUploadErrorCode, resolveUploadErrorMessageKey } from '@/utils/upload-error.util'
import type { UploadFile } from 'element-plus'
import type { Ref } from 'vue'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

export default (proposalId: Ref<string>, uploadTypes: UploadType[], errorCb?: (...args) => void) => {
  const { t, te } = useI18n()
  const proposalStore = useProposalStore()

  const isAppendixLoading = ref(false)
  const lastUploadErrorCode = ref<string | undefined>(undefined)

  const uploadsForType = computed<IUpload[]>(() => {
    return proposalStore.currentProposal?.uploads?.filter((upload) => uploadTypes.includes(upload.type)) ?? []
  })

  const handleUploadError = (error: unknown) => {
    const code = getUploadErrorCode(error)
    lastUploadErrorCode.value = code

    const messageKey = resolveUploadErrorMessageKey(code, (key) => te(key))
    const message = messageKey ? t(messageKey) : undefined

    if (errorCb) {
      errorCb(message)
    }
  }
  const handleUploadFile = async (file: UploadFile) => {
    isAppendixLoading.value = true
    lastUploadErrorCode.value = undefined
    try {
      const directUploadType = uploadTypes.find((type) =>
        Object.values(DirectUpload).includes(type as DirectUpload),
      ) as DirectUpload
      if (directUploadType && file.raw) {
        await proposalStore.uploadFile(proposalId.value, file.raw, directUploadType)
      } else {
        console.error('Upload not valid for direct upload')
      }
    } catch (error: unknown) {
      handleUploadError(error)
    }
    isAppendixLoading.value = false
  }

  const handleRemoveFile = async (id: string) => {
    isAppendixLoading.value = true
    const appendix = uploadsForType.value.find((file) => file._id === id)
    if (appendix) {
      try {
        await proposalStore.removeUpload(proposalId.value, id)
      } catch (error: unknown) {
        if (errorCb) {
          errorCb()
        }
      }
    }

    isAppendixLoading.value = false
  }

  const handleRemoveFiles = async (ids: string[]): Promise<void> => {
    isAppendixLoading.value = true

    try {
      await proposalStore.removeUploads(proposalId.value, ids)
    } catch (error: unknown) {
      if (errorCb) {
        errorCb()
      }
    }

    isAppendixLoading.value = false
  }

  const handleRemoveAllOfType = async (): Promise<void> => {
    const ids = uploadsForType.value.map((upload) => upload._id)
    await handleRemoveFiles(ids)
  }

  return {
    uploadsForType,
    handleUploadFile,
    handleRemoveFile,
    handleRemoveFiles,
    handleRemoveAllOfType,
    isAppendixLoading,
    lastUploadErrorCode,
  }
}
