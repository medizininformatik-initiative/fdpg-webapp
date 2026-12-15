<template>
  <!--
    Page 3's Method A part: the guidance the data source wrote, the released template to download, and the
    marked file the researcher uploads again. The marked file's own checks live elsewhere; this part stores the
    file and the template version, nothing more.
  -->
  <section
    v-loading="isLoading"
    class="variable-selection"
    data-testid="variable-selection"
    :aria-label="t('proposal.variables_title')"
  >
    <h3 class="title">{{ t('proposal.variables_title') }}</h3>

    <div
      v-if="guidanceText"
      class="guidance fdpg-formatted-text"
      data-testid="variable-guidance"
      v-html="guidanceText"
    />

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
          <strong>{{ t('proposal.variables_templateVersion', { version: selection.template.version }) }}</strong>
          <span class="mono">{{ selection.template.fileName }}</span>
          · {{ fileSize(selection.template.fileSize) }}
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
        <p v-else class="muted" data-testid="variable-no-file">{{ t('proposal.variables_noFile') }}</p>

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

    <!-- Room for the free-text field "Anything else about the data you need?", which is built separately. -->
    <slot />
  </section>
</template>

<script setup lang="ts">
import useNotifications from '@/composables/use-notifications'
import { VariableSelectionService } from '@/services/config-template/variable-selection.service'
import type { IVariableSelection } from '@/types/config-template.types'
import { getLocaleDateTimeString } from '@/utils/date.util'
import { downloadBlob } from '@/utils/download-blob.util'
import { getUploadErrorCode, resolveUploadErrorMessageKey } from '@/utils/upload-error.util'
import { localizedText } from '@/utils/localized-text.util'
import axios from 'axios'
import { ElMessageBox, type UploadFile } from 'element-plus'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{
  /** The application; without one nothing can be stored yet. */
  proposalId?: string
  /** The configured data source this part belongs to. */
  dataSourceKey: string
  /** Review mode, or an application the researcher can no longer change. */
  disabled?: boolean
}>()

const { t, te, locale } = useI18n()
const { showErrorMessage, showSuccessMessage } = useNotifications()
const service = new VariableSelectionService()

const selection = ref<IVariableSelection | undefined>(undefined)
const isUploading = ref(false)
const isLoading = ref(false)
const loadFailed = ref(false)

const guidanceText = computed(() => localizedText(selection.value?.template?.guidance?.text, locale.value))

const fileSize = (bytes: number) => `${Math.max(1, Math.round(bytes / 1024))} KB`

const statusOf = (error: unknown) => (axios.isAxiosError(error) ? error.response?.status : undefined)
/** A refusal the malware scan decided: its own message, not "wrong kind of file". */
const scanRefusal = (error: unknown) =>
  resolveUploadErrorMessageKey(getUploadErrorCode(error), (key) => te(key))


/** A part that could not be read says so: "no template released yet" would be a statement about the data
 *  source, and the researcher would believe it. */
const load = async () => {
  if (!props.proposalId) {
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
  isUploading.value = true
  try {
    selection.value = await service.upload(props.proposalId, props.dataSourceKey, uploadFile.raw)
    showSuccessMessage(t('proposal.variables_uploadSaved'))
  } catch (error) {
    const scanned = scanRefusal(error)
    if (scanned) {
      showErrorMessage(t(scanned))
      return
    }
    const status = statusOf(error)
    if (status === 400 || status === 422) {
      showErrorMessage(t('proposal.variables_uploadRefused'))
    } else if (status === 413) {
      showErrorMessage(t('proposal.variables_tooLarge'))
    } else if (status === 503) {
      showErrorMessage(t('proposal.variables_scannerDown'))
    } else {
      showErrorMessage(t('proposal.variables_uploadFailed'))
    }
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
    showSuccessMessage(t('proposal.variables_removed'))
  } catch {
    showErrorMessage(t('proposal.variables_removeFailed'))
  }
}

watch(() => [props.proposalId, props.dataSourceKey], load)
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
}
</style>
