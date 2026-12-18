<template>
  <!--
    FDPG-30: the Method B part of /ds/variables. The files of the data dictionary, one per wave: upload with the
    check report, "Discard" and "Request release". Prototype #/ds/variables (T-07 B). Shows nothing for a data
    source with another method.
  -->
  <section
    v-if="dataSourceKey"
    v-loading="isLoading"
    class="wave-files"
    data-testid="wave-files"
    :aria-label="t('dataDictionary.files')"
  >
    <div class="header">
      <h3 class="title">
        {{ t('dataDictionary.files') }} <small class="muted">{{ t('dataDictionary.onePerWave') }}</small>
      </h3>
      <el-upload
        action=""
        accept=".json,application/json"
        :auto-upload="false"
        :show-file-list="false"
        :disabled="isUploading"
        :on-change="onFileChosen"
      >
        <el-button type="primary" :loading="isUploading" data-testid="wave-files-upload">
          {{ t('dataDictionary.upload') }}
        </el-button>
      </el-upload>
    </div>
    <p class="lead">{{ t('dataDictionary.lead') }}</p>

    <p v-if="!isLoading && files.length === 0" class="muted" data-testid="wave-files-empty">
      {{ t('dataDictionary.empty') }}
    </p>

    <div v-for="group in groups" :key="group.id" class="wave" :data-testid="`wave-${group.id}`">
      <div class="wave__header">
        <strong>{{ groupTitle(group) }}</strong>
        <span v-if="group.released" class="muted">
          {{ t('dataDictionary.releasedVersion', { version: group.released.version }) }}
        </span>
        <span v-else-if="group.id !== UNREADABLE" class="muted">{{ t('dataDictionary.notVisibleYet') }}</span>
      </div>

      <div
        v-for="file in group.current"
        :key="file._id"
        class="file"
        :data-testid="`wave-file-${file._id}`"
        :data-status="file.status"
      >
        <div class="file__top">
          <div class="file__main">
            <div>
              <template v-if="file.version">
                <strong>{{ t('dataDictionary.version', { version: file.version }) }}</strong
                >{{ ' ' }}
              </template>
              <span class="mono">{{ file.fileName }}</span> · {{ fileSize(file.fileSize) }}
              <template v-if="file.readable">
                · {{ t('dataDictionary.variables', { n: file.summary.variables }, file.summary.variables) }}
              </template>
            </div>
            <small class="muted">
              {{ t('dataDictionary.uploaded', { date: getLocaleDateTimeString(file.uploadedAt) }) }}
            </small>
          </div>
          <span class="file__tags">
            <el-tag size="small" :type="statusTagType(file.status)" data-testid="wave-file-status">
              {{ t(`dataDictionary.status_${file.status}`) }}
            </el-tag>
            <el-tag v-if="file.summary.errors" size="small" type="danger" data-testid="wave-file-errors">
              {{ t('dataDictionary.errorCount', { n: file.summary.errors }, file.summary.errors) }}
            </el-tag>
            <el-tag v-else size="small" type="success">{{ t('dataDictionary.noErrors') }}</el-tag>
            <el-tag v-if="file.summary.warnings" size="small" type="warning" data-testid="wave-file-warnings">
              {{ t('dataDictionary.warningCount', { n: file.summary.warnings }, file.summary.warnings) }}
            </el-tag>
          </span>
        </div>

        <el-alert
          v-if="file.status === WaveFileStatus.SentBack"
          type="error"
          :closable="false"
          :title="t('dataDictionary.sentBack')"
          :description="file.releaseRequest?.sendBackReason"
          class="file__alert"
          data-testid="wave-file-sent-back"
        />

        <div v-if="reports[file._id]" class="report" data-testid="wave-file-report">
          <h4 class="report__title">{{ t('dataDictionary.report') }}</h4>
          <p v-if="file.readable" class="muted">
            {{
              t('dataDictionary.facts', {
                variables: file.summary.variables,
                questionnaires: file.summary.questionnaires.length,
                level1: file.summary.level1,
                level2: file.summary.level2,
              })
            }}
          </p>
          <ul class="problems">
            <li
              v-for="(problem, index) in reports[file._id].problems"
              :key="index"
              :class="['problem', problem.level === ProblemLevel.Error ? 'is-error' : 'is-warning']"
              :data-code="problem.code"
            >
              <strong>
                {{ problem.level === ProblemLevel.Error ? t('dataDictionary.error') : t('dataDictionary.warning') }}:
              </strong>
              {{ problemText(problem) }}
              <span v-if="problem.path" class="problem__place">
                {{ t('dataDictionary.place') }} <code>{{ problem.path }}</code>
              </span>
            </li>
            <li v-if="reports[file._id].problems.length === 0" class="problem is-ok">
              {{ t('dataDictionary.noProblems') }}
            </li>
          </ul>
          <div v-if="reports[file._id].changes" class="changes" data-testid="wave-file-changes">
            <h4 class="report__title">
              {{ t('dataDictionary.changes', { version: reports[file._id].changes!.againstVersion }) }}
            </h4>
            <p v-if="!hasChanges(reports[file._id].changes!)" class="muted">{{ t('dataDictionary.noChanges') }}</p>
            <template v-for="part in CHANGE_PARTS" :key="part">
              <p v-if="reports[file._id].changes![part].length" class="changes__line">
                <strong>{{
                  t(`dataDictionary.changes_${part}`, { n: reports[file._id].changes![part].length })
                }}</strong>
                <span class="mono">{{ reports[file._id].changes![part].join(', ') }}</span>
              </p>
            </template>
          </div>
        </div>

        <div class="file__actions">
          <el-button size="small" text data-testid="wave-file-toggle" @click="toggleReport(file)">
            {{ reports[file._id] ? t('dataDictionary.hideReport') : t('dataDictionary.showReport') }}
          </el-button>
          <template v-if="isOpen(file)">
            <el-button size="small" data-testid="wave-file-discard" @click="discard(file)">
              {{ t('dataDictionary.discard') }}
            </el-button>
            <el-tooltip
              :content="t('dataDictionary.uploadCorrectedFirst')"
              :disabled="canRequest(file)"
              placement="top"
            >
              <span>
                <el-button
                  size="small"
                  type="primary"
                  :disabled="!canRequest(file)"
                  data-testid="wave-file-request"
                  @click="openRequest(file)"
                >
                  {{ t('dataDictionary.requestRelease') }}
                </el-button>
              </span>
            </el-tooltip>
          </template>
        </div>
      </div>

      <p v-if="group.retired.length" class="muted small" data-testid="wave-retired">
        {{ t('dataDictionary.earlierVersions') }}
        {{ group.retired.map((file) => `${file.version} (${file.fileName})`).join(', ') }}
      </p>
    </div>

    <el-dialog
      class="fdpg-input-frame"
      v-model="request.open"
      :title="t('dataDictionary.requestRelease')"
      width="560px"
      append-to-body
    >
      <p>{{ t('dataDictionary.requestLead') }}</p>
      <el-form label-position="top" @submit.prevent="sendRequest">
        <el-form-item :label="t('dataDictionary.changeNoteDe')">
          <el-input v-model="request.de" type="textarea" :rows="2" maxlength="2000" data-testid="change-note-de" />
        </el-form-item>
        <el-form-item :label="t('dataDictionary.changeNoteEn')">
          <el-input v-model="request.en" type="textarea" :rows="2" maxlength="2000" data-testid="change-note-en" />
        </el-form-item>
        <p class="muted small">{{ t('dataDictionary.oneLanguageEnough') }}</p>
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
          {{ t('dataDictionary.requestRelease') }}
        </el-button>
      </template>
    </el-dialog>
  </section>
</template>

<script setup lang="ts">
import useNotifications from '@/composables/use-notifications'
import { DataDictionaryService } from '@/services/data-dictionary/data-dictionary.service'
import { DataSourceConfigService } from '@/services/data-source-config/data-source-config.service'
import {
  ProblemLevel,
  WaveFileStatus,
  type IWaveFile,
  type IWaveFileChanges,
  type IWaveFileProblem,
  type IWaveFileReport,
} from '@/types/data-dictionary.types'
import { VariableMethod } from '@/types/data-source-config.types'
import { pickDataSourceKey } from '@/utils/data-source-admin-key.util'
import { getLocaleDateTimeString } from '@/utils/date.util'
import axios from 'axios'
import { ElMessageBox, type UploadFile } from 'element-plus'
import { computed, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'

interface IWaveGroup {
  id: string
  wave: string | null
  current: IWaveFile[]
  released?: IWaveFile
  retired: IWaveFile[]
}

/** The group of files FDPG could not read: they belong to no wave. */
const UNREADABLE = 'unreadable'
const NO_WAVE = 'none'
const CHANGE_PARTS = ['added', 'removed', 'changed'] as const
const OPEN_STATUSES = [WaveFileStatus.Draft, WaveFileStatus.SentBack]

const { t } = useI18n()
const { showErrorMessage, showSuccessMessage } = useNotifications()
const dictionaryService = new DataDictionaryService()
const configService = new DataSourceConfigService()

const dataSourceKey = ref<string | undefined>(undefined)
const files = ref<IWaveFile[]>([])
const reports = ref<Record<string, IWaveFileReport>>({})
const isLoading = ref(false)
const isUploading = ref(false)
const request = reactive({ open: false, sending: false, fileId: '', de: '', en: '' })

/** One group per wave (newest first, as the API lists the files), then the files FDPG could not read. */
const groups = computed<IWaveGroup[]>(() => {
  const byId = new Map<string, IWaveGroup>()
  for (const file of files.value) {
    const id = file.readable ? (file.wave ?? NO_WAVE) : UNREADABLE
    if (!byId.has(id)) {
      byId.set(id, { id, wave: file.readable ? file.wave : null, current: [], retired: [] })
    }
    const group = byId.get(id)!
    if (file.status === WaveFileStatus.Retired) {
      group.retired.push(file)
    } else {
      group.current.push(file)
    }
    if (file.status === WaveFileStatus.Released) {
      group.released = file
    }
  }
  return [...byId.values()].sort((a, b) => Number(a.id === UNREADABLE) - Number(b.id === UNREADABLE))
})

const groupTitle = (group: IWaveGroup) => {
  if (group.id === UNREADABLE) {
    return t('dataDictionary.unreadable')
  }
  return group.wave ? t('dataDictionary.wave', { wave: group.wave }) : t('dataDictionary.noWave')
}

const statusTagType = (status: WaveFileStatus) =>
  ({
    [WaveFileStatus.Draft]: 'info',
    [WaveFileStatus.Pending]: 'warning',
    [WaveFileStatus.SentBack]: 'danger',
    [WaveFileStatus.Released]: 'success',
    [WaveFileStatus.Retired]: 'info',
  })[status] as 'info' | 'warning' | 'danger' | 'success'

const fileSize = (bytes: number) => `${Math.max(1, Math.round(bytes / 1024))} KB`

const isOpen = (file: IWaveFile) => OPEN_STATUSES.includes(file.status)
const canRequest = (file: IWaveFile) => file.readable && file.summary.errors === 0
const hasChanges = (changes: IWaveFileChanges) => CHANGE_PARTS.some((part) => changes[part].length > 0)

/** FDPG's message in the screen language; texts and values from the file are quoted as they are. */
const problemText = (problem: IWaveFileProblem) => {
  const params: Record<string, unknown> = { variable: problem.variable ?? '' }
  for (const [name, value] of Object.entries(problem.params ?? {})) {
    params[name] = value !== null && typeof value === 'object' ? JSON.stringify(value) : String(value ?? '')
  }
  let code = problem.code
  if (code === 'WAVE_ID_MISMATCH') {
    code = problem.params?.fileHasWave ? 'WAVE_ID_MISMATCH_FILE_HAS_WAVE' : 'WAVE_ID_MISMATCH_FILE_HAS_NONE'
  } else if (code === 'UNKNOWN_PROPERTY' && !problem.variable) {
    // On the package or a resource: there is no variable to name.
    code = 'UNKNOWN_PROPERTY_PACKAGE'
  }
  return t(`dataDictionary.problem_${code}`, params)
}

const statusOf = (error: unknown) => (axios.isAxiosError(error) ? error.response?.status : undefined)

const loadFiles = async () => {
  if (!dataSourceKey.value) {
    return
  }
  isLoading.value = true
  try {
    files.value = await dictionaryService.getAll(dataSourceKey.value)
  } catch {
    showErrorMessage(t('general.errorFetchingData'))
  } finally {
    isLoading.value = false
  }
}

const toggleReport = async (file: IWaveFile) => {
  if (reports.value[file._id]) {
    delete reports.value[file._id]
    return
  }
  try {
    reports.value[file._id] = await dictionaryService.getOne(file.dataSourceKey, file._id)
  } catch {
    showErrorMessage(t('general.errorFetchingData'))
  }
}

const onFileChosen = async (uploadFile: UploadFile) => {
  if (!uploadFile.raw || !dataSourceKey.value) {
    return
  }
  isUploading.value = true
  try {
    const report = await dictionaryService.upload(dataSourceKey.value, uploadFile.raw)
    reports.value = { [report._id]: report }
    showSuccessMessage(report.summary.errors ? t('dataDictionary.savedWithErrors') : t('dataDictionary.saved'))
    await loadFiles()
  } catch (error) {
    const status = statusOf(error)
    if (status === 409) {
      showErrorMessage(t('dataDictionary.waveWaiting'))
    } else if (status === 400 || status === 422) {
      showErrorMessage(t('dataDictionary.uploadRefused'))
    } else if (status === 413) {
      showErrorMessage(t('dataDictionary.tooLarge'))
    } else if (status === 503) {
      showErrorMessage(t('dataDictionary.scannerDown'))
    } else {
      showErrorMessage(t('dataDictionary.uploadFailed'))
    }
  } finally {
    isUploading.value = false
  }
}

const discard = async (file: IWaveFile) => {
  try {
    await ElMessageBox.confirm(
      t('dataDictionary.discardConfirm', { file: file.fileName }),
      t('dataDictionary.discard'),
      {
        confirmButtonText: t('dataDictionary.discard'),
        cancelButtonText: t('general.cancel'),
        type: 'warning',
      },
    )
  } catch {
    return
  }
  try {
    await dictionaryService.discard(file.dataSourceKey, file._id)
    delete reports.value[file._id]
    await loadFiles()
  } catch {
    showErrorMessage(t('dataDictionary.discardFailed'))
    await loadFiles()
  }
}

const openRequest = (file: IWaveFile) => {
  Object.assign(request, { open: true, sending: false, fileId: file._id, de: '', en: '' })
}

const sendRequest = async () => {
  if (!dataSourceKey.value || (!request.de.trim() && !request.en.trim())) {
    return
  }
  request.sending = true
  try {
    const report = await dictionaryService.requestRelease(dataSourceKey.value, request.fileId, {
      de: request.de.trim() || undefined,
      en: request.en.trim() || undefined,
    })
    if (reports.value[report._id]) {
      reports.value[report._id] = report
    }
    request.open = false
    showSuccessMessage(t('dataDictionary.requested'))
  } catch {
    showErrorMessage(t('dataDictionary.requestFailed'))
  } finally {
    request.sending = false
    await loadFiles()
  }
}

onMounted(async () => {
  try {
    const key = pickDataSourceKey((await configService.getMine()).map((item) => item.key))
    if (!key) {
      return
    }
    const dataSource = await configService.getOne(key)
    if (dataSource.variableMethod === VariableMethod.B) {
      dataSourceKey.value = dataSource.key
      await loadFiles()
    }
  } catch {
    showErrorMessage(t('general.errorFetchingData'))
  }
})
</script>

<style lang="scss" scoped>
@use '@/assets/sass/variable' as *;

.wave-files {
  .header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;

    .title {
      margin: 0;
    }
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

  .mono,
  code {
    font-family: monospace;
  }

  .wave {
    margin-bottom: 32px;

    &__header {
      display: flex;
      gap: 12px;
      align-items: baseline;
      margin-bottom: 8px;
    }
  }

  .file {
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

  .report {
    margin-top: 12px;

    &__title {
      margin: 12px 0 4px;
    }
  }

  .problems {
    list-style: none;
    padding: 0;
    margin: 0;
  }

  .problem {
    padding: 4px 0;

    &.is-error strong {
      color: $error;
    }

    &__place {
      display: block;
      color: $gray-900;
      font-size: 12px;
    }
  }

  .changes__line {
    margin: 4px 0;

    strong {
      margin-right: 8px;
    }
  }
}
</style>
