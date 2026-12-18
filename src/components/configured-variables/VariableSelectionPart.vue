<template>
  <!--
    Page 3's variables part of a configured data source. Method A brings the guidance the data source wrote,
    the released template to download, the marked file the researcher uploads again, and what FDPG read in
    it. Method B's own part is rendered in the slot. Every method ends with the one free-text field.

    A refused file is reported here, beside the upload, and never as a message that disappears: it names the
    file, says that nothing was stored, and carries the code a support request can be traced by.
  -->
  <section
    v-loading="isLoading"
    class="variable-selection"
    data-testid="variable-selection"
    :aria-label="t('proposal.variables_title')"
  >
    <h3 v-if="hasOwnBlock()" class="title">{{ t('proposal.variables_title') }}</h3>

    <template v-if="isMethodA">
      <div
        v-if="guidanceText"
        class="guidance fdpg-formatted-text"
        data-testid="variable-guidance"
        v-html="guidanceText"
      />
      <!-- FDPG-28: the pictures of the guidance, below its text and never wider than the column. -->
      <div v-if="guidanceImages.length" class="guidance-images" data-testid="variable-guidance-images">
        <figure v-for="image in guidanceImages" :key="image.imageId" class="guidance-image">
          <FdpgTextImage :image-id="image.imageId" :load="loadGuidanceImage" :alt="altText(image)" />
        </figure>
      </div>

      <p v-if="!proposalId" class="muted" data-testid="variable-no-application">
        {{ t('proposal.variables_saveFirst') }}
      </p>

      <p v-else-if="loadFailed" class="muted" data-testid="variable-load-failed">
        {{ t('general.errorFetchingData') }}
      </p>

      <template v-else-if="selection?.template">
        <p class="lead">{{ t('proposal.variables_lead') }}</p>
        <div class="template">
          <div>
            <!-- An explicit space: the compiler drops the line break between the two (18 December 2026). -->
            <strong>{{ t('proposal.variables_templateVersion', { version: selection.template.version }) }}</strong
            >{{ ' ' }}<span class="mono">{{ selection.template.fileName }}</span> ·
            {{ fileSize(selection.template.fileSize) }}
          </div>
          <el-button type="primary" plain data-testid="variable-download-template" @click="downloadTemplate">
            {{ t('proposal.variables_download') }}
          </el-button>
        </div>

        <el-alert
          v-if="selection.outdated"
          type="warning"
          :closable="false"
          show-icon
          class="outdated"
          data-testid="variable-outdated"
          :title="t('proposal.variables_outdated', { version: selection.template.version })"
          :description="t('proposal.variables_outdatedHint')"
        />

        <div class="upload">
          <el-alert
            v-if="refusal"
            type="error"
            :closable="false"
            show-icon
            class="refusal"
            data-testid="variable-refused"
            :title="`${t(refusal.titleKey)}: ${refusal.fileName}`"
          >
            {{ t(refusal.messageKey, { version: templateVersion }) }}
            {{ t('proposal.variables_notStored') }}
            <span class="mono" data-testid="variable-refused-code">{{ refusal.reference }}</span>
          </el-alert>

          <!-- Names no malware check: whether a scan runs is known only from the answer (`scanned`). -->
          <p v-if="isUploading" class="checking" role="status" data-testid="variable-checking">
            {{ t('proposal.variables_uploading') }}
          </p>

          <div v-if="selection.file" class="file" data-testid="variable-file">
            <div>
              <span class="mono">{{ selection.file.fileName }}</span> · {{ fileSize(selection.file.fileSize) }}
              <small class="muted">
                {{
                  t('proposal.variables_uploaded', {
                    date: getLocaleDateTimeString(selection.file.uploadedAt),
                    version: selection.file.templateVersion,
                  })
                }}
              </small>
            </div>
            <div class="file__actions">
              <el-button size="small" text data-testid="variable-download-file" @click="downloadMarked">
                {{ t('proposal.variables_downloadMine') }}
              </el-button>
              <el-button v-if="!disabled" size="small" data-testid="variable-remove" @click="remove">
                {{ t('proposal.variables_remove') }}
              </el-button>
            </div>
          </div>
          <ul
            v-if="selection.file"
            class="checks"
            data-testid="variable-checks"
            :aria-label="t('proposal.variables_checks')"
          >
            <li>{{ t('proposal.variables_checkType') }}</li>
            <li>{{ t('proposal.variables_checkSize', { size: fileSize(selection.file.fileSize) }) }}</li>
            <!-- Said only after a scan really ran: scanning can be switched off, and the line is a security claim. -->
            <li v-if="selection.file.scanned === true" data-testid="variable-check-scan">
              {{ t('proposal.variables_checkScan') }}
            </li>
            <li>{{ t('proposal.variables_checkVersion', { version: selection.file.templateVersion }) }}</li>
          </ul>

          <div v-if="markedCount !== undefined" class="marked" data-testid="variable-marked">
            <strong>{{ t('proposal.variables_marked', { count: markedCount }) }}</strong>
            <ul class="marked__rows">
              <li v-for="(row, index) in markedRows" :key="`${row.item}-${index}`">
                <span class="mono">{{ row.item }}</span>
                {{ row.description }}
              </li>
            </ul>
            <p v-if="markedRows.length < markedCount" class="muted small" data-testid="variable-marked-capped">
              {{ t('proposal.variables_markedCapped', { shown: markedRows.length, count: markedCount }) }}
            </p>
          </div>

          <p v-if="!selection.file" class="muted" data-testid="variable-no-file">
            {{ t('proposal.variables_noFile') }}
          </p>

          <el-upload
            v-if="!disabled"
            action=""
            accept=".xlsx,.ods,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.oasis.opendocument.spreadsheet,text/csv"
            :auto-upload="false"
            :show-file-list="false"
            :disabled="isUploading"
            :on-change="onFileChosen"
          >
            <el-button :loading="isUploading" data-testid="variable-upload">
              {{ selection.file ? t('proposal.variables_uploadAgain') : t('proposal.variables_upload') }}
            </el-button>
          </el-upload>
          <p class="muted small">{{ t('proposal.variables_accepted') }}</p>
        </div>
      </template>

      <p v-else-if="!isLoading" class="muted" data-testid="variable-no-template">
        {{ t('proposal.variables_noTemplate') }}
      </p>
    </template>

    <!-- The Method B part of page 3 belongs to its own component and is given this place. -->
    <slot />

    <VariableFreeTextField
      :method="variableMethod"
      :settings="settings"
      :model-value="text"
      :disabled="disabled"
      :id-suffix="dataSourceKey"
      :show-missing="showMissing"
      @update:model-value="(value: string) => emit('update:text', value)"
    />
  </section>
</template>

<script setup lang="ts">
import VariableFreeTextField from '@/components/configured-variables/VariableFreeTextField.vue'
import FdpgTextImage from '@/components/text-image/FdpgTextImage.vue'
import { TextImageService } from '@/services/text-image/text-image.service'
import useNotifications from '@/composables/use-notifications'
import { VariableSelectionService } from '@/services/config-template/variable-selection.service'
import { VARIABLE_FILE_LIMIT_BYTES, type IVariableSelection } from '@/types/config-template.types'
import { BadRequestError } from '@/types/bad-request-error.enum'
import { UploadError } from '@/types/upload-error.enum'
import type { ITextImage } from '@/types/text-image.types'
import { VariableMethod } from '@/types/data-source-config.types'
import type { IVariablesSettings } from '@/types/form-definition.types'
import { getLocaleDateTimeString } from '@/utils/date.util'
import { downloadBlob } from '@/utils/download-blob.util'
import {
  getUploadErrorCode,
  getUploadErrorMessageKey,
  getVariableFileRefusalTitleKey,
  resolveUploadErrorMessageKey,
} from '@/utils/upload-error.util'
import { localizedText } from '@/utils/localized-text.util'
import axios from 'axios'
import { ElMessageBox, type UploadFile } from 'element-plus'
import { computed, onMounted, ref, useSlots, watch } from 'vue'
import { useI18n } from 'vue-i18n'

const slots = useSlots()

const props = defineProps<{
  /** The application; without one nothing can be stored yet. */
  proposalId?: string
  /** Marks the required free text without an answer in red (FDPG-7). */
  showMissing?: boolean
  /** The configured data source this part belongs to. */
  dataSourceKey: string
  /** Its variable method: Method A brings the template block, Method B its own part in the slot. */
  variableMethod?: VariableMethod
  /** The page-3 settings of the form version the application holds. */
  settings?: IVariablesSettings
  /** The free-text answer of this data source's part. */
  text?: string
  /** Review mode, or an application the researcher can no longer change. */
  disabled?: boolean
}>()

const emit = defineEmits<{ 'update:text': [value: string] }>()

const { t, te, locale } = useI18n()
const { showErrorMessage, showSuccessMessage } = useNotifications()
const service = new VariableSelectionService()

/** What page 3 says about a file it turned away, next to the upload field. */
interface IRefusal {
  fileName: string
  titleKey: string
  messageKey: string
  /** The code a support request can be traced by: the API's own, or the HTTP status when it sent none. */
  reference: string
}

const selection = ref<IVariableSelection | undefined>(undefined)
const refusal = ref<IRefusal | undefined>(undefined)
const isUploading = ref(false)
const isLoading = ref(false)
const loadFailed = ref(false)

/** Only a Method A data source hands out a template, so only it reads and shows the template block. */
const isMethodA = computed(() => props.variableMethod === VariableMethod.A)

/**
 * The heading belongs to a block of its own: Method A's template, Method C's described field, or Method B's
 * part given in the slot. Without that block, a heading here would read as a second variables section holding
 * nothing but the free text.
 *
 * A function, not a computed: slots are not reactive, so a cached value would miss a slot the parent gives or
 * takes away on a later render.
 */
const hasOwnBlock = () => isMethodA.value || props.variableMethod === VariableMethod.C || Boolean(slots.default)

const guidanceText = computed(() => localizedText(selection.value?.template?.guidance?.text, locale.value))
const guidanceImages = computed(() => selection.value?.template?.guidance?.images ?? [])
const imageService = new TextImageService()
const altText = (image: ITextImage) => localizedText(image.alt, locale.value)
const loadGuidanceImage = (imageId: string) => imageService.getOfferedGuidanceImage(props.dataSourceKey, imageId)

/** Absent while the template is in the data source's own layout, or while FDPG could not read the file. */
const markedCount = computed(() => selection.value?.file?.markedCount)
const markedRows = computed(() => selection.value?.file?.markedRows ?? [])
const templateVersion = computed(() => selection.value?.template?.version ?? selection.value?.file?.templateVersion)

const fileSize = (bytes: number) => `${Math.max(1, Math.round(bytes / 1024))} KB`

const statusOf = (error: unknown) => (axios.isAxiosError(error) ? error.response?.status : undefined)

/** The message for a refusal the API sent no code for, or whose code has no wording of its own. */
const byStatus = (status: number | undefined): string => {
  if (status === 413) {
    return 'proposal.variables_tooLarge'
  }
  if (status === 503) {
    return 'proposal.variables_scannerDown'
  }
  return status === 400 || status === 422 ? 'proposal.variables_uploadRefused' : 'proposal.variables_uploadFailed'
}

/**
 * Turns a refused upload into one message beside the field.
 *
 * A check of this ticket's own has a title that names the problem; everything else keeps the wording it
 * already had, under the general title, so no refusal reads as "upload failed".
 */
const refuse = (fileName: string, error: unknown) => {
  const code = getUploadErrorCode(error)
  const ownTitle = getVariableFileRefusalTitleKey(code)
  if (ownTitle && code && te(getUploadErrorMessageKey(code)!)) {
    refusal.value = { fileName, titleKey: ownTitle, messageKey: getUploadErrorMessageKey(code)!, reference: code }
    return
  }
  const status = statusOf(error)
  const tooLarge = status === 413 || code === UploadError.FileTooLarge
  refusal.value = {
    fileName,
    titleKey: tooLarge ? 'proposal.variables_refusedSizeTitle' : 'proposal.variables_refusedTitle',
    messageKey: pageMessage(code, status, tooLarge),
    // Without an answer (a proxy cut the request off, the network failed) the reference is axios's own code.
    reference: code ?? (status ? String(status) : (axios.isAxiosError(error) && error.code) || 'ERR_NETWORK'),
  }
}

/**
 * Page 3's own wording first: the size names the 10 MB limit, and an unsupported format says which formats to
 * use (the shared "format not supported" text has no full stop and would run into the next sentence).
 */
const pageMessage = (code: string | undefined, status: number | undefined, tooLarge: boolean): string => {
  if (tooLarge) {
    return 'proposal.variables_tooLarge'
  }
  if (code === BadRequestError.UploadMimetypeNotSupported) {
    return 'proposal.variables_uploadRefused'
  }
  return resolveUploadErrorMessageKey(code, (key) => te(key)) ?? byStatus(status)
}

/** A part that could not be read says so: "no template released yet" would be a statement about the data
 *  source, and the researcher would believe it. */
const load = async () => {
  if (!props.proposalId || !isMethodA.value) {
    return
  }
  isLoading.value = true
  try {
    selection.value = await service.get(props.proposalId, props.dataSourceKey)
    loadFailed.value = false
  } catch {
    loadFailed.value = true
    showErrorMessage(t('general.errorFetchingData'))
  } finally {
    isLoading.value = false
  }
}

const downloadTemplate = async () => {
  const template = selection.value?.template
  if (!template) {
    return
  }
  try {
    downloadBlob(await service.downloadTemplate(props.dataSourceKey), template.fileName)
  } catch {
    showErrorMessage(t('general.errorFetchingData'))
  }
}

const downloadMarked = async () => {
  const file = selection.value?.file
  if (!file || !props.proposalId) {
    return
  }
  try {
    downloadBlob(await service.download(props.proposalId, props.dataSourceKey), file.fileName)
  } catch {
    showErrorMessage(t('general.errorFetchingData'))
  }
}

const onFileChosen = async (uploadFile: UploadFile) => {
  if (!uploadFile.raw || !props.proposalId) {
    return
  }
  refusal.value = undefined
  if (uploadFile.raw.size > VARIABLE_FILE_LIMIT_BYTES) {
    refusal.value = {
      fileName: uploadFile.name || uploadFile.raw.name,
      titleKey: 'proposal.variables_refusedSizeTitle',
      messageKey: 'proposal.variables_tooLarge',
      reference: UploadError.FileTooLarge,
    }
    return
  }
  isUploading.value = true
  try {
    selection.value = await service.upload(props.proposalId, props.dataSourceKey, uploadFile.raw)
    showSuccessMessage(t('proposal.variables_uploadSaved'))
  } catch (error) {
    refuse(uploadFile.name || uploadFile.raw.name, error)
  } finally {
    isUploading.value = false
  }
}

/** Removing deletes the stored file, so the researcher is asked first, as "Discard" asks a data source. */
const remove = async () => {
  if (!props.proposalId || !selection.value?.file) {
    return
  }
  try {
    await ElMessageBox.confirm(
      t('proposal.variables_removeConfirm', { file: selection.value.file.fileName }),
      t('proposal.variables_remove'),
      { confirmButtonText: t('proposal.variables_remove'), cancelButtonText: t('general.cancel'), type: 'warning' },
    )
  } catch {
    return
  }
  try {
    selection.value = await service.remove(props.proposalId, props.dataSourceKey)
    refusal.value = undefined
    showSuccessMessage(t('proposal.variables_removed'))
  } catch {
    showErrorMessage(t('proposal.variables_removeFailed'))
  }
}

watch(() => [props.proposalId, props.dataSourceKey, props.variableMethod], load)
onMounted(load)
</script>

<style lang="scss" scoped>
@use '@/assets/sass/variable' as *;

.variable-selection {
  .title {
    margin-top: 0;
  }

  .muted {
    color: $gray-900;
  }

  .small {
    font-size: 12px;
  }

  .mono {
    font-family: monospace;
  }

  .guidance {
    margin-bottom: 16px;
  }

  .guidance-images {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-bottom: 16px;
    max-width: 100%;
  }

  .guidance-image {
    margin: 0;
    max-width: 100%;
  }

  .template,
  .file {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
    border-top: 1px solid $gray-500;
    padding: 12px 0;
  }

  .file__actions {
    display: flex;
    gap: 8px;
  }

  .outdated {
    margin: 12px 0;
  }

  .upload {
    margin-top: 8px;
  }

  .refusal {
    margin-bottom: 12px;
  }

  .checking {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 8px 0;
  }

  .checks {
    margin: 8px 0;
    padding-left: 20px;

    li {
      margin: 2px 0;
    }
  }

  .marked {
    margin-top: 16px;

    &__rows {
      margin: 8px 0 0;
      padding-left: 20px;
    }
  }
}
</style>
