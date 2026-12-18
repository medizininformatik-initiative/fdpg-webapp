<template>
  <!--
    The Method A part of /ds/variables. The template researchers download: a new version, the guidance page 3
    shows, and "Request release". Shows nothing for a data source with another variable method.
  -->
  <section
    v-if="dataSourceKey"
    v-loading="isLoading"
    class="config-template"
    data-testid="config-template"
    :aria-label="t('admin.template_title')"
  >
    <div class="header">
      <h3 class="title">{{ t('admin.template_title') }}</h3>
      <el-upload
        action=""
        accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
        :auto-upload="false"
        :show-file-list="false"
        :disabled="isUploading"
        :on-change="onFileChosen"
      >
        <el-button type="primary" :loading="isUploading" data-testid="template-upload">
          {{ t('admin.template_upload') }}
        </el-button>
      </el-upload>
    </div>
    <p class="lead">{{ t('admin.template_lead') }}</p>

    <p v-if="!isLoading && templates.length === 0" class="muted" data-testid="template-empty">
      {{ t('admin.template_empty') }}
    </p>

    <div
      v-for="template in current"
      :key="template._id"
      class="version"
      :data-testid="`template-${template._id}`"
      :data-status="template.status"
    >
      <div class="version__top">
        <div class="version__main">
          <div>
            <template v-if="template.version">
              <strong>{{ t('admin.template_version', { version: template.version }) }}</strong
              >{{ ' ' }}
            </template>
            <span class="mono">{{ template.fileName }}</span> · {{ fileSize(template.fileSize) }}
          </div>
          <small class="muted">
            {{ t('admin.template_uploaded', { date: getLocaleDateTimeString(template.uploadedAt) }) }}
          </small>
        </div>
        <span class="version__tags">
          <el-tag size="small" :type="statusTagType(template.status)" data-testid="template-status">
            {{ t(`admin.template_status_${template.status}`) }}
          </el-tag>
          <el-tag v-if="template.fdpgFormat" size="small" type="success" data-testid="template-format">
            {{ t('admin.template_fdpgFormat') }}
          </el-tag>
          <el-tag v-else size="small" type="info" data-testid="template-format">
            {{ t('admin.template_ownLayout') }}
          </el-tag>
        </span>
      </div>

      <p v-if="template.columns.length" class="columns muted">
        {{ t('admin.template_columns') }} <span class="mono">{{ template.columns.join(' · ') }}</span>
      </p>
      <p v-else class="columns muted">{{ t('admin.template_noColumns') }}</p>

      <el-alert
        v-if="template.status === TemplateStatus.SentBack"
        type="error"
        :closable="false"
        :title="t('admin.template_sentBack')"
        :description="template.releaseRequest?.sendBackReason"
        class="version__alert"
        data-testid="template-sent-back"
      />

      <div class="version__actions">
        <el-button size="small" text data-testid="template-download" @click="download(template)">
          {{ t('admin.template_download') }}
        </el-button>
        <template v-if="isOpen(template)">
          <el-button size="small" data-testid="template-discard" @click="discard(template)">
            {{ t('admin.template_discard') }}
          </el-button>
          <el-button size="small" type="primary" data-testid="template-request" @click="openRequest(template)">
            {{ t('admin.template_requestRelease') }}
          </el-button>
        </template>
      </div>
    </div>

    <p v-if="retired.length" class="muted small" data-testid="template-retired">
      {{ t('admin.template_earlierVersions') }}
      {{ retired.map((template) => `${template.version} (${template.fileName})`).join(', ') }}
    </p>

    <!-- The guidance applies as soon as it is saved: it goes through no release. -->
    <div class="guidance" data-testid="template-guidance">
      <h3 class="title">{{ t('admin.template_guidance') }}</h3>
      <p class="lead">{{ t('admin.template_guidanceLead') }}</p>
      <el-form label-position="top">
        <el-form-item :label="t('admin.template_guidanceDe')">
          <FdpgTextEditor
            v-model="guidance.de"
            :max-length="10000"
            :formats="TEXT_EDITOR_FORMATS"
            data-testid="guidance-de"
          />
        </el-form-item>
        <el-form-item :label="t('admin.template_guidanceEn')">
          <FdpgTextEditor
            v-model="guidance.en"
            :max-length="10000"
            :formats="TEXT_EDITOR_FORMATS"
            data-testid="guidance-en"
          />
        </el-form-item>
      </el-form>

      <!-- FDPG-28: pictures below the text, each with its alternative text in German and English. -->
      <h4 class="pictures-title">{{ t('admin.template_guidancePictures') }}</h4>
      <p class="muted small">{{ t('admin.template_guidancePicturesHint') }}</p>
      <div class="pictures" data-testid="guidance-pictures">
        <figure
          v-for="(image, index) in guidanceImages"
          :key="image.imageId"
          class="picture"
          :data-testid="`guidance-picture-${index + 1}`"
        >
          <FdpgTextImage :image-id="image.imageId" :load="loadGuidanceImage" :alt="altText(image)" />
          <el-input
            v-model="altOf(image).de"
            size="small"
            :maxlength="TEXT_IMAGE_LIMITS.altText"
            :placeholder="t('textImage.altDe')"
            :aria-label="t('textImage.altDe')"
            :data-testid="`guidance-picture-${index + 1}-alt-de`"
          />
          <el-input
            v-model="altOf(image).en"
            size="small"
            :maxlength="TEXT_IMAGE_LIMITS.altText"
            :placeholder="t('textImage.altEn')"
            :aria-label="t('textImage.altEn')"
            :data-testid="`guidance-picture-${index + 1}-alt-en`"
          />
          <el-button
            link
            type="danger"
            size="small"
            :data-testid="`guidance-picture-${index + 1}-remove`"
            @click="guidanceImages.splice(index, 1)"
          >
            {{ t('textImage.remove') }}
          </el-button>
        </figure>
        <span v-if="!guidanceImages.length" class="muted small">{{ t('admin.template_guidanceNoPictures') }}</span>
      </div>
      <p v-if="missingAltText" class="alt-missing" role="alert" data-testid="guidance-alt-missing">
        {{ t('textImage.altRequired') }}
      </p>
      <el-button
        :disabled="guidanceImages.length >= TEXT_IMAGE_LIMITS.guidanceImages"
        data-testid="guidance-add-picture"
        @click="isImageDialogOpen = true"
      >
        {{ t('admin.template_guidanceAddPicture') }}
      </el-button>
      <el-button
        type="primary"
        :loading="isSavingGuidance"
        :disabled="missingAltText"
        data-testid="guidance-save"
        @click="saveGuidance"
      >
        {{ t('admin.template_guidanceSave') }}
      </el-button>
    </div>

    <TextImageDialog v-model="isImageDialogOpen" :upload="uploadGuidanceImage" @added="guidanceImages.push($event)" />

    <el-dialog
      class="fdpg-input-frame"
      v-model="request.open"
      :title="t('admin.template_requestRelease')"
      width="560px"
      append-to-body
    >
      <p>{{ t('admin.template_requestLead') }}</p>
      <el-form label-position="top" @submit.prevent="sendRequest">
        <el-form-item :label="t('admin.template_changeNoteDe')">
          <el-input v-model="request.de" type="textarea" :rows="2" maxlength="2000" data-testid="change-note-de" />
        </el-form-item>
        <el-form-item :label="t('admin.template_changeNoteEn')">
          <el-input v-model="request.en" type="textarea" :rows="2" maxlength="2000" data-testid="change-note-en" />
        </el-form-item>
        <p class="muted small">{{ t('admin.template_oneLanguageEnough') }}</p>
      </el-form>
      <template #footer>
        <el-button @click="request.open = false">{{ t('general.cancel') }}</el-button>
        <el-button
          type="primary"
          :disabled="!request.de.trim() && !request.en.trim()"
          :loading="request.sending"
          data-testid="change-note-send"
          @click="sendRequest"
        >
          {{ t('admin.template_requestRelease') }}
        </el-button>
      </template>
    </el-dialog>
  </section>
</template>

<script setup lang="ts">
import FdpgTextEditor from '@/components/FdpgTextEditor.vue'
import FdpgTextImage from '@/components/text-image/FdpgTextImage.vue'
import TextImageDialog from '@/components/text-image/TextImageDialog.vue'
import { TextImageService } from '@/services/text-image/text-image.service'
import type { ILocalizedText } from '@/types/data-source-config.types'
import { hasBothAltTexts, TEXT_IMAGE_LIMITS, type ITextImage } from '@/types/text-image.types'
import { localizedText } from '@/utils/localized-text.util'
import { TEXT_EDITOR_FORMATS } from '@/utils/text-editor-formats.util'
import useNotifications from '@/composables/use-notifications'
import { ConfigTemplateService } from '@/services/config-template/config-template.service'
import { DataSourceConfigService } from '@/services/data-source-config/data-source-config.service'
import { TemplateStatus, type IConfigTemplate } from '@/types/config-template.types'
import { VariableMethod } from '@/types/data-source-config.types'
import { pickDataSourceKey } from '@/utils/data-source-admin-key.util'
import { getLocaleDateTimeString } from '@/utils/date.util'
import { downloadBlob } from '@/utils/download-blob.util'
import { getUploadErrorCode, resolveUploadErrorMessageKey } from '@/utils/upload-error.util'
import { BadRequestError } from '@/types/bad-request-error.enum'
import axios from 'axios'
import { ElMessageBox, type UploadFile } from 'element-plus'
import { computed, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const OPEN_STATUSES = [TemplateStatus.Draft, TemplateStatus.SentBack]

const { t, te, locale } = useI18n()
const { showErrorMessage, showSuccessMessage } = useNotifications()
const templateService = new ConfigTemplateService()
const configService = new DataSourceConfigService()

const dataSourceKey = ref<string | undefined>(undefined)
const templates = ref<IConfigTemplate[]>([])
const guidance = reactive({ de: '', en: '' })
const imageService = new TextImageService()
/** The pictures of the guidance as edited; saved with the text. */
const guidanceImages = ref<ITextImage[]>([])
const isImageDialogOpen = ref(false)
const missingAltText = computed(() => guidanceImages.value.some((image) => !hasBothAltTexts(image)))
const loadGuidanceImage = (imageId: string) => imageService.getGuidanceImage(dataSourceKey.value ?? '', imageId)
const uploadGuidanceImage = (file: File) => imageService.uploadGuidanceImage(dataSourceKey.value ?? '', file)
const altText = (image: ITextImage) => localizedText(image.alt, locale.value)
/** The picture's alternative text, created on first use so that `v-model` can write into it. */
const altOf = (image: ITextImage): ILocalizedText => {
  if (!image.alt) {
    image.alt = {}
  }
  return image.alt
}
const copyImages = (images: ITextImage[] | undefined): ITextImage[] =>
  (images ?? []).map((image) => ({ imageId: image.imageId, alt: { ...image.alt } }))
const isLoading = ref(false)
const isUploading = ref(false)
const isSavingGuidance = ref(false)
const request = reactive({ open: false, sending: false, templateId: '', de: '', en: '' })

/** The versions the page shows in full: everything but the versions a later release has retired. */
const current = computed(() => templates.value.filter((template) => template.status !== TemplateStatus.Retired))
const retired = computed(() => templates.value.filter((template) => template.status === TemplateStatus.Retired))

const statusTagType = (status: TemplateStatus) =>
  ({
    [TemplateStatus.Draft]: 'info',
    [TemplateStatus.Pending]: 'warning',
    [TemplateStatus.SentBack]: 'danger',
    [TemplateStatus.Released]: 'success',
    [TemplateStatus.Retired]: 'info',
  })[status] as 'info' | 'warning' | 'danger' | 'success'

const fileSize = (bytes: number) => `${Math.max(1, Math.round(bytes / 1024))} KB`

const isOpen = (template: IConfigTemplate) => OPEN_STATUSES.includes(template.status)

const statusOf = (error: unknown) => (axios.isAxiosError(error) ? error.response?.status : undefined)
/** This upload takes .xlsx and .csv only, so its macro refusal names those two, not .ods as page 3's does. */
const TEMPLATE_MACROS_KEY = 'admin.template_refusedMacros'
/** A refusal the API coded (malware scan, macros): its own message, not "wrong kind of file". */
const scanRefusal = (error: unknown) => {
  const code = getUploadErrorCode(error)
  if (code === BadRequestError.VariableFileHasMacros && te(TEMPLATE_MACROS_KEY)) {
    return TEMPLATE_MACROS_KEY
  }
  return resolveUploadErrorMessageKey(code, (key) => te(key))
}

const loadTemplates = async () => {
  if (!dataSourceKey.value) {
    return
  }
  isLoading.value = true
  try {
    templates.value = await templateService.getAll(dataSourceKey.value)
  } catch {
    showErrorMessage(t('general.errorFetchingData'))
  } finally {
    isLoading.value = false
  }
}

const onFileChosen = async (uploadFile: UploadFile) => {
  if (!uploadFile.raw || !dataSourceKey.value) {
    return
  }
  isUploading.value = true
  try {
    const stored = await templateService.upload(dataSourceKey.value, uploadFile.raw)
    showSuccessMessage(stored.fdpgFormat ? t('admin.template_savedFdpgFormat') : t('admin.template_savedOwnLayout'))
    await loadTemplates()
  } catch (error) {
    const scanned = scanRefusal(error)
    if (scanned) {
      showErrorMessage(t(scanned))
      return
    }
    const status = statusOf(error)
    if (status === 409) {
      showErrorMessage(t('admin.template_alreadyWaiting'))
    } else if (status === 400 || status === 422) {
      showErrorMessage(t('admin.template_uploadRefused'))
    } else if (status === 413) {
      showErrorMessage(t('admin.template_tooLarge'))
    } else if (status === 503) {
      showErrorMessage(t('admin.template_scannerDown'))
    } else {
      showErrorMessage(t('admin.template_uploadFailed'))
    }
  } finally {
    isUploading.value = false
  }
}

const download = async (template: IConfigTemplate) => {
  try {
    downloadBlob(await templateService.download(template.dataSourceKey, template._id), template.fileName)
  } catch {
    showErrorMessage(t('general.errorFetchingData'))
  }
}

const discard = async (template: IConfigTemplate) => {
  try {
    await ElMessageBox.confirm(
      t('admin.template_discardConfirm', { file: template.fileName }),
      t('admin.template_discard'),
      { confirmButtonText: t('admin.template_discard'), cancelButtonText: t('general.cancel'), type: 'warning' },
    )
  } catch {
    return
  }
  try {
    await templateService.discard(template.dataSourceKey, template._id)
  } catch {
    showErrorMessage(t('admin.template_discardFailed'))
  }
  await loadTemplates()
}

const openRequest = (template: IConfigTemplate) => {
  Object.assign(request, { open: true, sending: false, templateId: template._id, de: '', en: '' })
}

const sendRequest = async () => {
  if (!dataSourceKey.value || (!request.de.trim() && !request.en.trim())) {
    return
  }
  request.sending = true
  try {
    await templateService.requestRelease(dataSourceKey.value, request.templateId, {
      de: request.de.trim() || undefined,
      en: request.en.trim() || undefined,
    })
    request.open = false
    showSuccessMessage(t('admin.template_requested'))
  } catch {
    showErrorMessage(t('admin.template_requestFailed'))
  } finally {
    request.sending = false
    await loadTemplates()
  }
}

const saveGuidance = async () => {
  if (!dataSourceKey.value || missingAltText.value) {
    return
  }
  isSavingGuidance.value = true
  try {
    const saved = await templateService.saveGuidance(
      dataSourceKey.value,
      {
        de: guidance.de || undefined,
        en: guidance.en || undefined,
      },
      guidanceImages.value,
    )
    guidance.de = saved.text?.de ?? ''
    guidance.en = saved.text?.en ?? ''
    guidanceImages.value = copyImages(saved.images)
    showSuccessMessage(t('admin.template_guidanceSaved'))
  } catch {
    showErrorMessage(t('admin.template_guidanceFailed'))
  } finally {
    isSavingGuidance.value = false
  }
}

onMounted(async () => {
  try {
    const key = pickDataSourceKey((await configService.getMine()).map((item) => item.key))
    if (!key) {
      return
    }
    const dataSource = await configService.getOne(key)
    if (dataSource.variableMethod !== VariableMethod.A) {
      return
    }
    dataSourceKey.value = dataSource.key
    // The versions are loaded first: guidance that cannot be read must not leave the page claiming there is
    // no template, which would invite a needless upload.
    await loadTemplates()
    const stored = await templateService.getGuidance(dataSource.key)
    guidance.de = stored.text?.de ?? ''
    guidance.en = stored.text?.en ?? ''
    guidanceImages.value = copyImages(stored.images)
  } catch {
    showErrorMessage(t('general.errorFetchingData'))
  }
})
</script>

<style lang="scss" scoped>
@use '@/assets/sass/variable' as *;

.config-template {
  .header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
  }

  .title {
    margin: 0;
  }

  .lead {
    margin: 8px 0 24px;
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

  .version {
    border-top: 1px solid $gray-500;
    padding: 12px 0;

    &__top {
      display: flex;
      justify-content: space-between;
      gap: 16px;
    }

    &__tags {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      align-items: flex-start;
    }

    &__alert {
      margin-top: 8px;
    }

    &__actions {
      display: flex;
      gap: 8px;
      margin-top: 8px;
    }
  }

  .columns {
    margin: 4px 0 0;
    font-size: 12px;
  }

  .guidance {
    margin-top: 32px;
    border-top: 1px solid $gray-500;
    padding-top: 16px;
  }

  .pictures-title {
    margin: 16px 0 4px;
  }

  .pictures {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin: 8px 0 12px;
  }

  .picture {
    display: flex;
    flex-direction: column;
    gap: 6px;
    width: 240px;
    max-width: 100%;
    margin: 0;
    padding: 8px;
    border: 1px solid $gray-500;
    border-radius: 6px;
  }

  .alt-missing {
    color: #f56c6c;
    font-size: 13px;
  }
}
</style>
