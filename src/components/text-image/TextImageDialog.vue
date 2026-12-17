<template>
  <!-- FDPG-6, FDPG-28: "Add a picture". PNG, JPEG or SVG up to 2 MB, with its alternative text in German and
       English. The API checks the type again from the file's content, refuses anything else and cleans an SVG. -->
  <el-dialog
    class="fdpg-input-frame"
    :model-value="modelValue"
    :title="t('textImage.dialogTitle')"
    width="600px"
    append-to-body
    data-testid="text-image-dialog"
    @update:model-value="close"
  >
    <p class="muted small">{{ t('textImage.rules') }}</p>
    <el-form label-position="top" @submit.prevent="submit">
      <el-form-item :label="t('textImage.chooseFile')">
        <input
          ref="fileInput"
          type="file"
          :accept="TEXT_IMAGE_ACCEPT"
          data-testid="text-image-file"
          @change="onFileChange"
        />
        <p v-if="fileError" class="text-image-dialog__error" role="alert" data-testid="text-image-file-error">
          {{ fileError }}
        </p>
      </el-form-item>
      <el-form-item :label="t('textImage.altDe')">
        <el-input
          v-model="altDe"
          :maxlength="TEXT_IMAGE_LIMITS.altText"
          show-word-limit
          data-testid="text-image-alt-de"
        />
      </el-form-item>
      <el-form-item :label="t('textImage.altEn')">
        <el-input
          v-model="altEn"
          :maxlength="TEXT_IMAGE_LIMITS.altText"
          show-word-limit
          data-testid="text-image-alt-en"
        />
      </el-form-item>
      <p class="muted small">{{ t('textImage.altHint') }}</p>
    </el-form>
    <template #footer>
      <el-button @click="close(false)">{{ t('general.cancel') }}</el-button>
      <el-button
        type="primary"
        :disabled="!canSubmit"
        :loading="isUploading"
        data-testid="text-image-submit"
        @click="submit"
      >
        {{ t('textImage.upload') }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import {
  TEXT_IMAGE_ACCEPT,
  TEXT_IMAGE_LIMITS,
  isTextImageFile,
  type ITextImage,
  type ITextImageUploaded,
} from '@/types/text-image.types'
import axios from 'axios'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{
  modelValue: boolean
  /** Uploads the chosen file; the caller knows the route (guide or guidance). */
  upload: (file: File) => Promise<ITextImageUploaded>
}>()

const emit = defineEmits<{
  'update:modelValue': [open: boolean]
  /** The uploaded picture with its alternative text, to place in the text. */
  added: [image: ITextImage]
}>()

const { t } = useI18n()
const fileInput = ref<HTMLInputElement>()
const file = ref<File>()
const fileError = ref('')
const altDe = ref('')
const altEn = ref('')
const isUploading = ref(false)

const canSubmit = computed(() => !!file.value && !!altDe.value.trim() && !!altEn.value.trim() && !isUploading.value)

const reset = () => {
  file.value = undefined
  fileError.value = ''
  altDe.value = ''
  altEn.value = ''
  if (fileInput.value) {
    fileInput.value.value = ''
  }
}

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      reset()
    }
  },
)

const close = (open = false) => {
  if (!open && !isUploading.value) {
    emit('update:modelValue', false)
  }
}

/** A first check in the browser, to answer at once; the API's check of the bytes is the one that counts. */
const onFileChange = (event: Event) => {
  const chosen = (event.target as HTMLInputElement).files?.[0]
  file.value = undefined
  fileError.value = ''
  if (!chosen) {
    return
  }
  if (!isTextImageFile(chosen)) {
    fileError.value = t('textImage.wrongType')
    return
  }
  if (chosen.size > TEXT_IMAGE_LIMITS.bytes) {
    fileError.value = t('textImage.tooLarge')
    return
  }
  file.value = chosen
}

const errorKeyOf = (error: unknown): string => {
  const status = axios.isAxiosError(error) ? error.response?.status : undefined
  if (status === 413) {
    return 'textImage.tooLarge'
  }
  if (status === 400) {
    return 'textImage.wrongType'
  }
  return 'textImage.uploadFailed'
}

const submit = async () => {
  if (!canSubmit.value || !file.value) {
    return
  }
  isUploading.value = true
  try {
    const uploaded = await props.upload(file.value)
    emit('added', { imageId: uploaded.imageId, alt: { de: altDe.value.trim(), en: altEn.value.trim() } })
    isUploading.value = false
    close(false)
  } catch (error) {
    console.warn(error)
    fileError.value = t(errorKeyOf(error))
  } finally {
    isUploading.value = false
  }
}
</script>

<style lang="scss" scoped>
@use '@/assets/sass/variable' as *;

.muted {
  color: $gray-800;
}

.small {
  font-size: 13px;
}

.text-image-dialog__error {
  margin: 6px 0 0;
  color: #f56c6c;
  font-size: 13px;
}
</style>
