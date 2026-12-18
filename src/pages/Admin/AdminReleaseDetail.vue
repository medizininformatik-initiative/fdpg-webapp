<template>
  <!--
    Minimal release: Admin reviews one request and releases it or sends it back with a reason. A form version
    shows its changes against the last released version, the field list and the preview (FDPG-17). The schema
    download (FDPG-22) is not here.
  -->
  <div v-loading="isLoading" class="admin-release-detail" data-testid="admin-release-detail">
    <el-breadcrumb separator="/" class="crumbs">
      <el-breadcrumb-item :to="{ name: RouteName.AdminReleases }">{{ t('sidebar.releases') }}</el-breadcrumb-item>
      <el-breadcrumb-item>{{ request ? requestTitle : id }}</el-breadcrumb-item>
    </el-breadcrumb>

    <el-empty v-if="!isLoading && !request" :description="t('admin.releases_notFound')" data-testid="release-missing">
      <el-button type="primary" @click="router.push({ name: RouteName.AdminReleases })">
        {{ t('admin.releases_backToList') }}
      </el-button>
    </el-empty>

    <template v-else-if="request">
      <h2 class="title">{{ requestTitle }}</h2>
      <div class="head">
        <el-tag size="small" disable-transitions>{{ sourceName }}</el-tag>
        <el-tag size="small" :type="statusTagType" data-testid="release-status">{{ statusText }}</el-tag>
        <span class="muted">
          {{
            t('admin.releases_askedOn', {
              date: getLocaleDateTimeString(request.requestedAt),
              user: requesterOf(request),
            })
          }}
        </span>
        <span v-if="request.formVersion?.basedOnVersion" class="muted">
          {{ t('admin.releases_basedOn', { version: request.formVersion.basedOnVersion }) }}
        </span>
      </div>

      <p v-if="changeNote" class="note" data-testid="release-change-note">
        <strong>{{ t('admin.releases_changeNote') }}:</strong> {{ changeNote }}
      </p>

      <el-alert
        v-if="request.status === ConfigReleaseStatus.Released"
        type="success"
        :closable="false"
        show-icon
        class="banner"
        :title="t('admin.releases_releasedAs', { version: decidedVersion })"
        :description="
          t('admin.releases_decidedBy', { date: getLocaleDateTimeString(request.decidedAt), user: deciderOf(request) })
        "
      />
      <el-alert
        v-else-if="request.status === ConfigReleaseStatus.SentBack"
        type="error"
        :closable="false"
        show-icon
        class="banner"
        :title="t('admin.releases_sentBack')"
        :description="`${getLocaleDateTimeString(request.decidedAt)} · ${deciderOf(request)}: ${
          request.sendBackReason ?? ''
        }`"
      />
      <el-alert
        v-else-if="request.blocked"
        type="error"
        :closable="false"
        show-icon
        class="banner"
        :title="t('admin.releases_blocked')"
        :description="t('admin.releases_blockedLead')"
        data-testid="release-blocked"
      />
      <el-alert
        v-else-if="request.targetMissing"
        type="warning"
        :closable="false"
        show-icon
        class="banner"
        :title="t('admin.releases_targetReplaced')"
        :description="t('admin.releases_targetReplacedLead')"
        data-testid="release-target-missing"
      />

      <!-- Form version: the field list, and the pages as researchers will see them (FDPG-17). -->
      <template v-if="request.kind === ConfigReleaseKind.FormVersion">
        <el-tabs v-if="request.formVersion" v-model="formTab" class="block">
          <el-tab-pane name="changes" :label="changesTabLabel" data-testid="release-changes">
            <p v-if="baseState === 'first'" class="muted" data-testid="release-changes-first">
              {{ t('admin.releases_changesFirst') }}
            </p>
            <p v-else-if="baseState === 'failed'" class="muted" data-testid="release-changes-error">
              {{ t('general.errorFetchingData') }}
            </p>
            <el-skeleton v-else-if="baseState !== 'loaded'" :rows="3" animated />
            <template v-else>
              <p class="muted small">
                {{ t('admin.releases_changesLead', { version: targetVersionText, base: baseVersion }) }}
              </p>
              <table class="plain" data-testid="release-changes-table">
                <thead>
                  <tr>
                    <th class="col-change">{{ t('admin.releases_changesColChange') }}</th>
                    <th>{{ t('admin.releases_changesColItem') }}</th>
                    <th class="col-page">{{ t('admin.releases_page') }}</th>
                    <th>{{ t('admin.releases_changesColDetails') }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="(change, index) in changes"
                    :key="index"
                    :data-change="change.type"
                    :data-kind="change.item.kind"
                    :data-page="change.page"
                  >
                    <td>
                      <el-tag size="small" :type="CHANGE_TAG_TYPES[change.type]" disable-transitions>
                        {{ t(`admin.releases_changesType_${change.type}`) }}
                      </el-tag>
                    </td>
                    <td>{{ changeItemText(change) }}</td>
                    <td>{{ change.page }}. {{ t(PAGE_TITLE_KEYS[change.page]) }}</td>
                    <td>
                      <span v-for="(detail, detailIndex) in change.details" :key="detailIndex" class="block-line">
                        {{ t(`admin.releases_changes_${detail.key}`, detail.params ?? {}) }}
                      </span>
                    </td>
                  </tr>
                  <tr v-if="!changes.length">
                    <td colspan="4" class="muted" data-testid="release-changes-none">
                      {{ t('admin.releases_changesNone', { base: baseVersion }) }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </template>
          </el-tab-pane>
          <el-tab-pane name="fields" :label="t('admin.releases_fieldList')" data-testid="release-field-list">
            <p class="muted small">{{ t('admin.releases_fieldListLead', { version: targetVersionText }) }}</p>
            <table class="plain">
              <thead>
                <tr>
                  <th class="col-page">{{ t('admin.releases_page') }}</th>
                  <th class="col-basic">{{ t('admin.releases_basicFields') }}</th>
                  <th>{{ t('admin.releases_ownQuestions') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="page in fieldList" :key="page.page" :data-page="page.page">
                  <td>
                    <strong>{{ t(page.titleKey) }}</strong>
                  </td>
                  <td>
                    <span v-if="!page.basic.length" class="muted">-</span>
                    <span
                      v-for="field in page.basic"
                      :key="field.key"
                      class="block-line"
                      :class="{ 'not-asked': !field.enabled }"
                      :data-basic="field.key"
                    >
                      D2 {{ field.d2 }} {{ t(basicFieldLabelKey(field.key)) }}
                      <template v-if="field.enabled && !field.required">
                        ({{ t('admin.releases_optional') }})
                      </template>
                      <template v-if="field.filledOn">
                        ({{ t('admin.basicField_filledOnPage', { page: field.filledOn }) }})
                      </template>
                      <el-tag v-if="!field.enabled" size="small" data-testid="release-not-asked">
                        {{ t('admin.releases_notAsked') }}
                      </el-tag>
                    </span>
                  </td>
                  <td>
                    <span v-if="!page.own.length" class="muted">-</span>
                    <!--
                      FDPG-10: questions say whether they are optional; headings, information texts, groups and formatted
                      texts say what they are, as they ask nothing. A question in a group sits indented under it.
                    -->
                    <span
                      v-for="element in page.own"
                      :key="element.fieldId"
                      class="block-line"
                      :class="{ 'in-group': !!groupOf(element, page.own) }"
                      :data-field="element.fieldId"
                    >
                      {{ localizedText(element.label, locale) || t(`admin.formEditor_type_${element.type}`) }}
                      <template v-if="!isAnswerable(element)"
                        >({{ t(`admin.formEditor_type_${element.type}`) }})</template
                      >
                      <template v-else-if="!element.required">({{ t('admin.releases_optional') }})</template>
                    </span>
                  </td>
                </tr>
                <tr v-if="!fieldList.length">
                  <td colspan="3" class="muted">{{ t('admin.releases_noFields') }}</td>
                </tr>
              </tbody>
            </table>
          </el-tab-pane>
          <el-tab-pane name="preview" :label="t('admin.releases_previewSlot')" data-testid="release-preview">
            <ConfiguredFormPreview
              :form="request.formVersion"
              :catalogue="basicFields"
              :variable-method="variableMethod"
              :data-source-label="sourceName"
            />
          </el-tab-pane>
        </el-tabs>
        <!-- No document, no field list: the empty one would read as a version that asks nothing. -->
        <section v-else class="block" data-testid="release-field-list">
          <h3 class="block__title">{{ t('admin.releases_fieldList') }}</h3>
          <p class="muted">{{ t('admin.releases_targetReplaced') }}</p>
        </section>

        <section v-if="request.formVersion" class="block" data-testid="release-free-text">
          <h3 class="block__title">{{ t('admin.releases_freeTextTitle') }}</h3>
          <dl class="facts">
            <dt>{{ t('admin.releases_freeTextQuestion') }}</dt>
            <dd data-testid="release-free-text-label">{{ freeText.label }}</dd>
            <dt>{{ t('admin.releases_freeTextAnswering') }}</dt>
            <dd data-testid="release-free-text-required">
              {{ freeText.required ? t('admin.releases_freeTextRequired') : t('admin.releases_freeTextOptional') }}
            </dd>
            <template v-if="freeText.info">
              <dt>{{ t('admin.releases_freeTextInfo') }}</dt>
              <dd data-testid="release-free-text-info">{{ freeText.info }}</dd>
            </template>
            <template v-if="freeText.description">
              <dt>{{ t('admin.releases_freeTextDescription') }}</dt>
              <dd data-testid="release-free-text-description">{{ freeText.description }}</dd>
            </template>
          </dl>
        </section>
      </template>

      <!-- Wave file: the check report. -->
      <section v-else-if="request.kind === ConfigReleaseKind.WaveFile" class="block" data-testid="release-wave-file">
        <h3 class="block__title">{{ t('admin.releases_waveFile') }}</h3>
        <template v-if="request.waveFile">
          <dl class="facts">
            <dt>{{ t('admin.releases_waveLabel') }}</dt>
            <dd>{{ waveText }}</dd>
            <dt>{{ t('admin.releases_version') }}</dt>
            <dd>{{ request.waveFile.version ?? '-' }}</dd>
            <dt>{{ t('admin.releases_file') }}</dt>
            <dd>
              <span class="mono">{{ request.waveFile.fileName }}</span>
              · {{ fileSize(request.waveFile.fileSize) }} ·
              {{ t('admin.releases_uploadedOn', { date: getLocaleDateString(request.waveFile.uploadedAt) }) }}
            </dd>
            <dt>{{ t('admin.releases_variablesLabel') }}</dt>
            <dd data-testid="release-variable-count">
              {{
                t(
                  'admin.releases_variables',
                  { n: request.waveFile.summary.variables },
                  request.waveFile.summary.variables,
                )
              }}
            </dd>
          </dl>

          <h4 class="block__subtitle">{{ t('admin.releases_checkResults') }}</h4>
          <p v-if="!request.waveFile.readable" class="muted">{{ t('admin.releases_unreadableFile') }}</p>
          <ul v-else-if="request.waveFile.problems.length" class="problems" data-testid="release-problems">
            <li
              v-for="(problem, index) in request.waveFile.problems"
              :key="index"
              :class="['problem', problem.level === ProblemLevel.Error ? 'is-error' : 'is-warning']"
              :data-code="problem.code"
            >
              <strong>
                {{ problem.level === ProblemLevel.Error ? t('dataDictionary.error') : t('dataDictionary.warning') }}:
              </strong>
              {{ problemText(problem) }}
            </li>
          </ul>
          <p v-else class="muted">{{ t('dataDictionary.noProblems') }}</p>

          <template v-if="request.waveFile.changes">
            <h4 class="block__subtitle">
              {{ t('admin.releases_changedAgainst', { version: request.waveFile.changes.againstVersion }) }}
            </h4>
            <p v-for="part in CHANGE_PARTS" :key="part" class="changes-line">
              <strong>{{ t(`dataDictionary.changes_${part}`, { n: request.waveFile.changes[part].length }) }}</strong>
              <span class="mono">{{ request.waveFile.changes[part].join(', ') || '-' }}</span>
            </p>
          </template>
        </template>
        <p v-else class="muted">{{ t('admin.releases_targetReplaced') }}</p>
      </section>

      <!-- The template file and what its header row said about the layout. -->
      <section v-else class="block" data-testid="release-template">
        <h3 class="block__title">{{ t('admin.releases_template') }}</h3>
        <template v-if="request.template">
          <dl class="facts">
            <dt>{{ t('admin.releases_file') }}</dt>
            <dd>
              <span class="mono">{{ request.template.fileName }}</span>
              · {{ fileSize(request.template.fileSize) }} ·
              {{ t('admin.releases_uploadedOn', { date: getLocaleDateString(request.template.uploadedAt) }) }}
            </dd>
            <dt>{{ t('admin.releases_templateFormat') }}</dt>
            <dd data-testid="release-template-format">
              {{ request.template.fdpgFormat ? t('admin.releases_fdpgFormat') : t('admin.releases_ownLayout') }}
            </dd>
            <dt>{{ t('admin.releases_templateColumns') }}</dt>
            <dd class="mono" data-testid="release-template-columns">
              {{ request.template.columns.join(' · ') || t('admin.releases_templateNoColumns') }}
            </dd>
          </dl>
          <el-button plain data-testid="release-template-download" @click="downloadTemplate">
            {{ t('admin.releases_templateDownload') }}
          </el-button>
        </template>
        <p v-else class="muted">{{ t('admin.releases_targetReplaced') }}</p>
      </section>

      <div v-if="request.status === ConfigReleaseStatus.Pending" class="decide">
        <el-checkbox v-model="reviewed" :disabled="cannotRelease" data-testid="release-reviewed">
          {{ t(reviewedKey) }}
        </el-checkbox>
        <div class="decide__buttons">
          <el-button type="primary" plain data-testid="release-send-back" @click="openSendBack">
            {{ t('admin.releases_sendBack') }}
          </el-button>
          <el-button
            type="primary"
            :disabled="!reviewed || cannotRelease"
            :loading="isDeciding"
            data-testid="release-release"
            @click="release"
          >
            {{ releaseButtonText }}
          </el-button>
        </div>
      </div>

      <el-dialog
        class="fdpg-input-frame"
        v-model="sendBack.open"
        :title="t('admin.releases_sendBack')"
        width="560px"
        append-to-body
      >
        <p>{{ t('admin.releases_sendBackLead', { request: requestTitle, user: requesterOf(request) }) }}</p>
        <el-form label-position="top" @submit.prevent>
          <el-form-item :label="t('admin.releases_reason')">
            <el-input
              v-model="sendBack.reason"
              type="textarea"
              :rows="3"
              maxlength="2000"
              data-testid="send-back-reason"
            />
          </el-form-item>
        </el-form>
        <template #footer>
          <el-button @click="sendBack.open = false">{{ t('general.cancel') }}</el-button>
          <el-button
            type="primary"
            :disabled="!sendBack.reason.trim()"
            :loading="isDeciding"
            data-testid="send-back-confirm"
            @click="confirmSendBack"
          >
            {{ t('admin.releases_sendBack') }}
          </el-button>
        </template>
      </el-dialog>
    </template>
  </div>
</template>

<script setup lang="ts">
import { basicFieldNameKey, groupOf, isAnswerable, questionsOfPage } from '@/utils/configured-form'
import { BASIC_FIELD_LABEL_KEYS } from '@/utils/configured-form'
import { compareFormVersions, type FormChangeType, type IFormChange, plainExcerpt } from '@/utils/form-version-changes'
import { normalizeBasicRows } from '@/utils/form-editor.util'
import ConfiguredFormPreview from '@/components/configured-form/ConfiguredFormPreview.vue'
import useNotifications from '@/composables/use-notifications'
import { ConfigReleaseService } from '@/services/config-release/config-release.service'
import { ConfigTemplateService } from '@/services/config-template/config-template.service'
import { DataSourceConfigService } from '@/services/data-source-config/data-source-config.service'
import { FormDefinitionService } from '@/services/form-definition/form-definition.service'
import { ConfigReleaseKind, ConfigReleaseStatus, type IConfigReleaseDetail } from '@/types/config-release.types'
import { ProblemLevel, type IWaveFileProblem } from '@/types/data-dictionary.types'
import { VariableMethod } from '@/types/data-source-config.types'
import { type IBasicField, type IFormDefinition, type IFormElement } from '@/types/form-definition.types'
import { RouteName } from '@/types/route-name.enum'
import { deciderOf, requesterOf } from '@/utils/config-release.util'
import { getLocaleDateString, getLocaleDateTimeString } from '@/utils/date.util'
import { downloadBlob } from '@/utils/download-blob.util'
import { localizedText } from '@/utils/localized-text.util'
import { waveFileProblemText } from '@/utils/wave-file-problem.util'
import axios from 'axios'
import { computed, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

/** The wizard pages a data source's own questions and basic fields can sit on. */
const FORM_PAGES = [3, 4, 5, 6, 7, 8] as const
const PAGE_TITLE_KEYS: Record<number, string> = {
  2: 'sidebar.Guide',
  3: 'sidebar.Variables',
  4: 'sidebar.Casesohort',
  5: 'sidebar.DataUsage',
  6: 'sidebar.ProjectDetails',
  7: 'sidebar.ProjectParticipants',
  8: 'sidebar.ResearchProject',
  9: 'sidebar.FinalCheck',
}
const CHANGE_TAG_TYPES: Record<FormChangeType, 'success' | 'danger' | 'warning'> = {
  added: 'success',
  removed: 'danger',
  changed: 'warning',
}
const CHANGE_PARTS = ['added', 'removed', 'changed'] as const
const REVIEWED_KEYS: Record<ConfigReleaseKind, string> = {
  [ConfigReleaseKind.FormVersion]: 'admin.releases_reviewedForm',
  [ConfigReleaseKind.WaveFile]: 'admin.releases_reviewedWaveFile',
  [ConfigReleaseKind.Template]: 'admin.releases_reviewedTemplate',
}

const props = defineProps<{
  /** Id of the release request. */
  id: string
}>()

const { t, locale } = useI18n()
const router = useRouter()
const { showErrorMessage, showSuccessMessage } = useNotifications()
const releaseService = new ConfigReleaseService()
const configService = new DataSourceConfigService()
const formDefinitionService = new FormDefinitionService()
const configTemplateService = new ConfigTemplateService()

const request = ref<IConfigReleaseDetail | undefined>(undefined)
const basicFields = ref<IBasicField[]>([])
const shortName = ref<string | undefined>(undefined)
const variableMethod = ref<VariableMethod | undefined>(undefined)
const isLoading = ref(false)
const isDeciding = ref(false)
const reviewed = ref(false)
const formTab = ref<'changes' | 'fields' | 'preview'>('changes')
const sendBack = reactive({ open: false, reason: '' })

const sourceName = computed(() => shortName.value ?? request.value?.dataSourceKey ?? '')

const waveText = computed(() =>
  request.value?.wave ? t('admin.releases_wave', { wave: request.value.wave }) : t('admin.releases_noWave'),
)

/**
 * A wave file brings its own version; a form version or a template gets its number from the release. A request
 * sent back keeps the number it would have got; one sent back before the API kept that number has none.
 */
const knownVersion = computed(() => {
  if (!request.value) {
    return undefined
  }
  return request.value.kind === ConfigReleaseKind.WaveFile
    ? (request.value.targetVersion ?? '?')
    : (request.value.releasedVersion ?? request.value.sentBackVersion ?? request.value.nextVersion)
})

const targetVersionText = computed(() => String(knownVersion.value ?? '?'))

const decidedVersion = computed(() =>
  request.value?.kind === ConfigReleaseKind.WaveFile
    ? (request.value.targetVersion ?? '?')
    : (request.value?.releasedVersion ?? '?'),
)

const requestTitle = computed(() => {
  if (!request.value) {
    return ''
  }
  const params = {
    source: sourceName.value,
    kind: t(`admin.releases_kind_${request.value.kind}`),
    version: targetVersionText.value,
    wave: waveText.value,
  }
  if (request.value.kind === ConfigReleaseKind.WaveFile) {
    return t('admin.releases_titleWave', params)
  }
  return t(knownVersion.value === undefined ? 'admin.releases_titleNoVersion' : 'admin.releases_title', params)
})

const statusText = computed(() =>
  request.value?.status === ConfigReleaseStatus.Pending && request.value.blocked
    ? t('admin.releases_blocked')
    : t(`admin.releases_status_${request.value?.status}`),
)

const statusTagType = computed(() => {
  if (request.value?.status === ConfigReleaseStatus.Released) {
    return 'success'
  }
  return request.value?.status === ConfigReleaseStatus.Pending && !request.value.blocked ? 'warning' : 'danger'
})

const changeNote = computed(() => localizedText(request.value?.changeNote, locale.value))

const reviewedKey = computed(() => REVIEWED_KEYS[request.value?.kind ?? ConfigReleaseKind.FormVersion])

/** A target that failed its check or is gone cannot go live. Such a request can only be sent back. */
const cannotRelease = computed(() => Boolean(request.value?.blocked || request.value?.targetMissing))

const releaseButtonText = computed(() =>
  request.value?.kind === ConfigReleaseKind.WaveFile
    ? t('admin.releases_releaseWave', { wave: waveText.value, version: targetVersionText.value })
    : t('admin.releases_release', { version: targetVersionText.value }),
)

/** N5: a basic field carries the label researchers see, in the preview and here alike (Jira FDPG-7). */
const basicFieldLabelKey = (key: string) => BASIC_FIELD_LABEL_KEYS[key] ?? basicFieldNameKey(key)

/**
 * The "Changes" tab (FDPG-17): the requested version against the last released one. A request for version n
 * compares with n - 1; version 1 has nothing before it.
 */
const baseVersion = computed(() => {
  const target = request.value?.releasedVersion ?? request.value?.nextVersion
  return target === undefined ? undefined : target - 1
})
const baseForm = ref<IFormDefinition>()
const baseState = ref<'idle' | 'loading' | 'loaded' | 'failed' | 'first'>('idle')

const loadBase = async () => {
  baseForm.value = undefined
  const base = baseVersion.value
  if (base === undefined || !request.value) {
    baseState.value = 'failed'
    return
  }
  if (base < 1) {
    baseState.value = 'first'
    return
  }
  baseState.value = 'loading'
  try {
    baseForm.value = await formDefinitionService.getVersion(request.value.dataSourceKey, base)
    baseState.value = 'loaded'
  } catch {
    baseState.value = 'failed'
  }
}

const changes = computed<IFormChange[]>(() =>
  request.value?.formVersion && baseForm.value
    ? compareFormVersions(baseForm.value, request.value.formVersion, basicFields.value, locale.value)
    : [],
)

const changesTabLabel = computed(() =>
  baseState.value === 'loaded'
    ? t('admin.releases_changesTabCount', { n: changes.value.length })
    : t('admin.releases_changesTab'),
)

const changeItemText = (change: IFormChange): string => {
  switch (change.item.kind) {
    case 'basicField':
      return t(basicFieldLabelKey(change.item.key))
    case 'freeText':
      return freeText.value.label
    case 'notes':
      return t('admin.releases_changesNotesItem')
    case 'statement':
      return plainExcerpt(localizedText(change.item.text, locale.value)) || '-'
    default:
      return localizedText(change.item.label, locale.value) || '-'
  }
}

/** Every basic field in its place and the data source's own questions, page by page (prototype note 4). */
const fieldList = computed(() => {
  const form = request.value?.formVersion
  if (!form) {
    return []
  }
  // A version stored before a field joined the catalogue asks it and does not require it (FDPG-7), as researchers see.
  const settings = new Map(normalizeBasicRows(basicFields.value, form.basicFields).map((row) => [row.key, row]))
  return FORM_PAGES.map((page) => ({
    page,
    titleKey: PAGE_TITLE_KEYS[page],
    basic: basicFields.value
      .filter((field) => field.page === page)
      .map((field) => ({
        key: field.key,
        d2: field.d2,
        enabled: settings.get(field.key)?.enabled ?? false,
        required: settings.get(field.key)?.required ?? false,
        filledOn:
          field.researcherPage !== undefined && field.researcherPage !== field.page ? field.researcherPage : undefined,
      })),
    // In the order researchers see them: the questions of a group (FDPG-10) right after it.
    own: questionsOfPage(form.elements, page).filter((element: IFormElement) => !element.basicField),
  })).filter((page) => page.basic.length > 0 || page.own.length > 0)
})

/**
 * What page 3 asks beside the method. Method C always asks the free text and carries the description;
 * Method A and B ask it with the version's own label and may leave it optional.
 */
const freeText = computed(() => {
  const settings = request.value?.formVersion?.variables ?? {}
  const isMethodC = variableMethod.value === VariableMethod.C
  return {
    label: isMethodC
      ? t('proposal.variables_freeTextLabelC')
      : localizedText(settings.freeTextLabel, locale.value) || t('proposal.variables_freeTextLabel'),
    required: isMethodC || settings.freeTextRequired === true,
    description: isMethodC ? localizedText(settings.methodCDescription, locale.value) : '',
    info: isMethodC ? '' : localizedText(settings.freeTextInfo, locale.value),
  }
})

const fileSize = (bytes: number) => `${Math.max(1, Math.round(bytes / 1024))} KB`

/** The template Admin is reviewing, as the data source uploaded it. */
const downloadTemplate = async () => {
  const template = request.value?.template
  if (!template) {
    return
  }
  try {
    downloadBlob(await configTemplateService.download(template.dataSourceKey, template._id), template.fileName)
  } catch {
    showErrorMessage(t('general.errorFetchingData'))
  }
}

const problemText = (problem: IWaveFileProblem) => {
  const { key, params } = waveFileProblemText(problem)
  return t(key, params)
}

const load = async () => {
  isLoading.value = true
  try {
    request.value = await releaseService.getOne(props.id)
    reviewed.value = false
    if (request.value.kind === ConfigReleaseKind.FormVersion && basicFields.value.length === 0) {
      basicFields.value = await formDefinitionService.getBasicFields()
    }
    if (request.value.kind === ConfigReleaseKind.FormVersion && request.value.formVersion) {
      // A failed read of the version before leaves the rest of the review usable.
      loadBase()
    }
    const config = await configService.getOne(request.value.dataSourceKey)
    shortName.value = config.shortName
    variableMethod.value = config.variableMethod
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      request.value = undefined
    } else if (!request.value) {
      showErrorMessage(t('general.errorFetchingData'))
    }
  } finally {
    isLoading.value = false
  }
}

const decided = async (error: unknown) => {
  if (axios.isAxiosError(error) && error.response?.status === 409) {
    showErrorMessage(t('admin.releases_decidedAlready'))
    await load()
    return true
  }
  return false
}

const release = async () => {
  if (!request.value) {
    return
  }
  isDeciding.value = true
  const wasWaveFile = request.value.kind === ConfigReleaseKind.WaveFile
  const wave = waveText.value
  try {
    request.value = await releaseService.release(props.id)
    const version = decidedVersion.value
    showSuccessMessage(
      wasWaveFile ? t('admin.releases_releasedWave', { wave, version }) : t('admin.releases_released', { version }),
    )
  } catch (error) {
    if (!(await decided(error))) {
      showErrorMessage(t('admin.releases_releaseFailed'))
    }
  } finally {
    isDeciding.value = false
  }
}

const openSendBack = () => {
  Object.assign(sendBack, { open: true, reason: '' })
}

const confirmSendBack = async () => {
  if (!request.value || !sendBack.reason.trim()) {
    return
  }
  isDeciding.value = true
  const requestedBy = requesterOf(request.value)
  try {
    request.value = await releaseService.sendBack(props.id, sendBack.reason.trim())
    sendBack.open = false
    showSuccessMessage(t('admin.releases_sentBackTo', { user: requestedBy }))
  } catch (error) {
    if (!(await decided(error))) {
      showErrorMessage(t('admin.releases_sendBackFailed'))
    }
  } finally {
    isDeciding.value = false
  }
}

onMounted(load)
</script>

<style lang="scss" scoped>
@use '@/assets/sass/variable' as *;

.admin-release-detail {
  .crumbs {
    margin-bottom: 16px;
  }

  .title {
    font-size: 32px;
    margin: 0 0 8px;
  }

  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
    margin-bottom: 16px;
  }

  .note {
    margin: 0 0 16px;
  }

  .banner {
    margin-bottom: 16px;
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

  .block {
    margin-top: 24px;

    &__title {
      margin: 0 0 8px;
    }

    &__subtitle {
      margin: 16px 0 4px;
    }
  }

  .block-line {
    display: block;
  }

  .in-group {
    padding-left: 16px;
  }

  .not-asked {
    color: $gray-900;
    text-decoration: line-through;
  }

  .plain {
    width: 100%;
    border-collapse: collapse;

    th,
    td {
      text-align: left;
      vertical-align: top;
      padding: 8px;
      border-bottom: 1px solid $gray-500;
    }

    .col-change {
      width: 110px;
    }

    .col-page {
      width: 22%;
    }

    .col-basic {
      width: 38%;
    }
  }

  .facts {
    display: grid;
    grid-template-columns: 220px 1fr;
    gap: 4px 16px;
    margin: 0 0 16px;

    dt {
      font-weight: 600;
    }

    dd {
      margin: 0;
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
  }

  .changes-line {
    margin: 4px 0;

    strong {
      margin-right: 8px;
    }
  }

  .decide {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 24px;
    flex-wrap: wrap;
    margin-top: 32px;
    padding-top: 16px;
    border-top: 1px solid $gray-500;

    &__buttons {
      display: flex;
      gap: 12px;
    }
  }
}
</style>
