<template>
  <div class="form-editor fdpg-input-frame" v-loading="editor.isLoading.value" data-testid="data-source-admin-form">
    <header class="form-editor__header">
      <div>
        <h2 class="form-editor__title">
          {{ dataSourceName ? t('admin.formEditor_title', { source: dataSourceName }) : t('sidebar.formEditor') }}
        </h2>
        <div v-if="hasRecord" class="form-editor__status" data-testid="form-editor-status">
          <el-tag v-if="editor.live.value" type="success" data-testid="form-editor-live">
            {{ t('admin.formEditor_liveVersion', { version: editor.live.value.version }) }}
          </el-tag>
          <el-tag v-else type="info">{{ t('admin.formEditor_noVersionYet') }}</el-tag>
          <el-tag v-if="editor.draft.value" data-testid="form-editor-draft">
            {{
              editor.draft.value.basedOnVersion
                ? t('admin.formEditor_draftBasedOn', { version: editor.draft.value.basedOnVersion })
                : t('admin.formEditor_draftOf', { version: editor.nextVersion.value })
            }}
          </el-tag>
          <el-tag v-if="editor.pending.value" type="warning" data-testid="form-editor-pending">
            {{ t('admin.formEditor_pendingVersion', { version: editor.pendingRequest.value?.nextVersion ?? '' }) }}
          </el-tag>
          <span v-if="editor.draft.value" class="form-editor__save" data-testid="form-editor-save-state">
            {{ saveStateText }}
          </span>
        </div>
      </div>
      <div v-if="hasRecord" class="form-editor__actions">
        <template v-if="editor.draft.value">
          <el-button
            text
            data-testid="form-editor-preview"
            @click="router.push({ name: RouteName.DataSourceAdminPreview })"
          >
            {{ t('admin.formPreview_title') }}
          </el-button>
          <el-button :loading="isChecking" data-testid="form-editor-check" @click="check">
            {{ t('admin.formEditor_check') }}
          </el-button>
          <el-button type="primary" data-testid="form-editor-request" @click="openRequest">
            {{ t('admin.formEditor_request') }}
          </el-button>
        </template>
        <el-button
          v-else-if="editor.view.value === 'live'"
          type="primary"
          :loading="isStarting"
          data-testid="form-editor-start"
          @click="start"
        >
          {{ t('admin.formEditor_startDraft') }}
        </el-button>
      </div>
    </header>

    <el-empty
      v-if="!editor.isLoading.value && editor.loadFailed.value"
      data-testid="form-editor-load-failed"
      :description="t('general.errorFetchingData')"
    />
    <el-empty
      v-else-if="!editor.isLoading.value && !editor.key.value"
      data-testid="form-editor-no-access"
      :description="t('dashboard.noDataSourceAccessTitle')"
    />
    <el-empty
      v-else-if="!editor.isLoading.value && !hasRecord"
      data-testid="form-editor-no-record"
      :description="t('admin.formEditor_noRecord')"
    />

    <template v-else-if="hasRecord && !editor.isLoading.value">
      <el-alert
        v-if="editor.draft.value && editor.sentBackRequest.value"
        type="error"
        :closable="false"
        show-icon
        class="form-editor__banner"
        :title="t('admin.formEditor_sentBack')"
        data-testid="form-editor-sent-back"
      >
        {{ editor.sentBackRequest.value.sendBackReason }}
      </el-alert>
      <el-alert
        v-if="editor.pending.value"
        type="warning"
        :closable="false"
        show-icon
        class="form-editor__banner"
        :title="t('admin.formEditor_waiting')"
        data-testid="form-editor-waiting"
      >
        {{
          editor.live.value
            ? t('admin.formEditor_waitingText', {
                version: editor.pendingRequest.value?.nextVersion ?? '',
                live: editor.live.value.version,
              })
            : t('admin.formEditor_waitingTextFirst', { version: editor.pendingRequest.value?.nextVersion ?? '' })
        }}
      </el-alert>
      <el-alert
        v-else-if="editor.view.value === 'live'"
        type="info"
        :closable="false"
        show-icon
        class="form-editor__banner"
        :title="t('admin.formEditor_liveVersion', { version: editor.live.value?.version })"
        data-testid="form-editor-live-banner"
      >
        {{ t('admin.formEditor_liveText', { version: editor.live.value?.version }) }}
      </el-alert>
      <el-alert
        v-if="editor.saveFailed.value"
        type="error"
        :closable="false"
        show-icon
        class="form-editor__banner"
        :title="t('admin.formEditor_saveFailed')"
        data-testid="form-editor-save-failed"
      />

      <el-empty
        v-if="editor.view.value === 'none'"
        :description="t('admin.formEditor_emptyTitle')"
        data-testid="form-editor-empty"
      >
        <p class="form-editor__hint">{{ t('admin.formEditor_emptyText') }}</p>
        <el-button type="primary" :loading="isStarting" data-testid="form-editor-start" @click="start">
          {{ t('admin.formEditor_startVersion1') }}
        </el-button>
      </el-empty>

      <template v-else>
        <el-alert
          v-if="editor.problems.value"
          :type="problemType"
          :closable="false"
          class="form-editor__banner"
          :title="problemCountText"
          data-testid="form-editor-problems"
        >
          <p v-if="!allProblems.length">{{ t('admin.formEditor_noProblems') }}</p>
          <ul class="form-editor__problems">
            <li
              v-for="(entry, index) in allProblems"
              :key="index"
              :class="`is-${entry.level}`"
              :data-testid="`form-editor-problem-${entry.problem.code}`"
            >
              <span>{{ entry.level === 'error' ? t('admin.formEditor_error') : t('admin.formEditor_warning') }}:</span>
              {{ describe(entry.problem) }}
              <el-link
                v-if="entry.problem.page || entry.problem.fieldId"
                type="primary"
                @click="showProblem(entry.problem)"
              >
                {{ t('admin.formEditor_show') }}
              </el-link>
            </li>
          </ul>
          <p class="form-editor__hint">{{ t('admin.formEditor_errorsBlock') }}</p>
        </el-alert>

        <div class="form-editor__grid" :class="{ 'is-read-only': editor.readOnly.value }">
          <nav class="form-editor__pages" :aria-label="t('admin.formEditor_pages')">
            <!-- FDPG-6: page 2 holds the data source's notes, page 9 its statements; both have no questions. -->
            <button
              v-for="pageNumber in EDITOR_PAGES_WITH_TEXTS"
              :key="pageNumber"
              type="button"
              class="form-editor__page"
              :class="{ 'is-on': pageNumber === page }"
              :aria-current="pageNumber === page ? 'page' : undefined"
              :data-testid="`form-editor-page-${pageNumber}`"
              @click="pickPage(pageNumber)"
            >
              <span class="form-editor__page-n">{{ pageNumber }}</span>
              <span class="form-editor__page-l">{{ t(EDITOR_PAGE_TITLE_KEYS[pageNumber]) }}</span>
              <span
                v-if="!GUIDE_TEXT_PAGES.includes(pageNumber)"
                class="form-editor__page-c"
                :class="{ 'is-warn': (counts.get(pageNumber) ?? 0) > FIELDS_PER_PAGE_WARNING }"
                :title="t('admin.formEditor_fieldsOnPage')"
              >
                {{ counts.get(pageNumber) ?? 0 }}
              </span>
            </button>
          </nav>

          <section
            v-if="editor.key.value"
            v-show="isGuideTextPage"
            class="form-editor__canvas"
            :aria-label="pageTitle"
            data-testid="form-editor-guide-texts"
          >
            <h3 class="form-editor__canvas-title">{{ pageTitle }}</h3>
            <FormEditorGuideTexts
              ref="guideTexts"
              :data-source-key="editor.key.value"
              :form="editor.draft.value ?? editor.pending.value ?? editor.live.value"
              :read-only="editor.readOnly.value"
              :section="page === 9 ? 'statements' : 'notes'"
            />
          </section>
          <section
            v-show="!isGuideTextPage"
            class="form-editor__canvas"
            :aria-label="pageTitle"
            data-testid="form-editor-canvas"
          >
            <h3 class="form-editor__canvas-title">{{ pageTitle }}</h3>
            <el-alert
              v-if="(counts.get(page) ?? 0) > FIELDS_PER_PAGE_WARNING"
              type="warning"
              :closable="false"
              show-icon
              class="form-editor__banner"
              :title="t('admin.formEditor_pageLong', { n: counts.get(page), limit: FIELDS_PER_PAGE_WARNING })"
            />
            <p v-if="page === 3" class="form-editor__hint" data-testid="form-editor-page3-hint">
              {{ t('admin.formEditor_page3Hint') }}
            </p>

            <FormEditorBasicFields
              :catalogue="editor.catalogue.value"
              :rows="editor.shownBasicRows.value"
              :page="page"
              :read-only="editor.readOnly.value"
              :as-questions="asQuestions"
              @update:rows="(rows) => (editor.basicRows.value = rows)"
            />

            <h3 class="form-editor__section">
              {{ t('admin.formEditor_yourQuestions', { n: pageElements.length }) }}
            </h3>
            <component
              :is="editor.readOnly.value ? 'div' : 'button'"
              v-for="element in pageElements"
              :key="keyOf(element)"
              :type="editor.readOnly.value ? undefined : 'button'"
              class="form-editor__element"
              :class="{
                'is-selected': element === selected,
                'is-follow-up': !!element.condition,
                'is-in-group': !!element.groupId && !element.condition,
                'is-group': element.type === FormElementType.Group,
              }"
              :data-testid="`form-editor-element-${pageElements.indexOf(element)}`"
              @click="!editor.readOnly.value && (selected = element)"
            >
              <span class="form-editor__element-type">
                {{ t(`admin.formEditor_type_${element.type}`) }}
                <template v-if="element.required && isAnswerable(element)">
                  · <strong>{{ t('admin.formEditor_required') }}</strong>
                </template>
                <el-tag v-if="isTypeOfUse(element)" size="small" type="info" data-testid="form-editor-basic-question">
                  {{ t('admin.formEditor_basicFieldQuestion') }}
                </el-tag>
                <el-tag
                  v-if="changeOf(element)"
                  size="small"
                  :type="changeOf(element) === 'Added' ? 'success' : undefined"
                >
                  {{ t(`admin.formEditor_change${changeOf(element)}`) }}
                </el-tag>
              </span>
              <span class="form-editor__element-label">
                {{ localizedText(element.label, locale) || t('admin.formEditor_noLabel') }}
                <span v-if="localizedText(element.help, locale)" class="form-editor__has-help">
                  ({{ t('admin.formEditor_hasHelp') }})
                </span>
              </span>
              <span v-if="element.type === FormElementType.Info" class="form-editor__element-text">
                {{ localizedText(element.text, locale) }}
              </span>
              <!-- FDPG-10: the words of a formatted text, without its formatting; interpolated, never v-html. -->
              <span v-else-if="element.type === FormElementType.FormattedText" class="form-editor__element-text">
                {{ visibleText(localizedText(element.text, locale)) }}
              </span>
              <span v-if="element.options?.length" class="form-editor__element-options">
                <span v-for="(option, index) in element.options" :key="index">
                  {{ localizedText(option.label, locale) || '…' }}
                  <template v-if="option.specify">+ {{ t('admin.formEditor_text') }}</template>
                </span>
              </span>
              <span
                v-if="element.condition"
                class="form-editor__element-condition"
                :class="{ 'is-broken': hasBrokenCondition(editor.shownElements.value, element) }"
              >
                {{ conditionText(element) }}
              </span>
            </component>
            <p v-if="!pageElements.length" class="form-editor__hint">
              {{
                editor.readOnly.value ? t('admin.formEditor_noQuestionsReadOnly') : t('admin.formEditor_noQuestions')
              }}
            </p>
            <p v-if="retiredElements.length" class="form-editor__retired" data-testid="form-editor-retired">
              {{ t('admin.formEditor_retiredList') }}
              <template v-for="(element, index) in retiredElements" :key="keyOf(element)">
                "{{ localizedText(element.label, locale) || t('admin.formEditor_noLabel') }}"
                <el-link
                  v-if="!editor.readOnly.value"
                  type="primary"
                  :data-testid="`form-editor-ask-again-${index}`"
                  @click="askAgain(element)"
                >
                  {{ t('admin.formEditor_askAgain') }}
                </el-link>
                <template v-if="index < retiredElements.length - 1">; </template>
              </template>
            </p>
          </section>

          <aside v-if="!editor.readOnly.value && !isGuideTextPage" class="form-editor__side">
            <h3 class="form-editor__section">{{ t('admin.formEditor_add') }}</h3>
            <div class="form-editor__palette">
              <el-button
                v-for="type in EDITOR_ELEMENT_TYPES"
                :key="type"
                size="small"
                :data-testid="`form-editor-add-${type}`"
                @click="add(type)"
              >
                {{ t(`admin.formEditor_type_${type}`) }}
              </el-button>
            </div>
            <h3 class="form-editor__section">{{ t('admin.formEditor_settings') }}</h3>
            <FormEditorElementSettings
              v-if="selected"
              :key="keyOf(selected)"
              v-model:element="selected"
              :elements="editor.elements.value"
              :released="isReleased(selected)"
              @move="(direction) => moveWithinPage(editor.elements.value, selected!, direction)"
              @page="changePage"
              @remove="removeSelected"
            />
            <p v-else class="form-editor__hint">{{ t('admin.formEditor_pick') }}</p>
          </aside>
        </div>
      </template>
    </template>

    <FormEditorReleaseDialog
      v-model="requestOpen"
      :next-version="editor.nextVersion.value"
      :live-version="editor.live.value?.version"
      :changes="changes"
      :basic-fields-on="editor.basicRows.value.filter((row) => row.enabled && !asQuestions.has(row.key)).length"
      :errors="editor.problems.value?.errors ?? []"
      :sending="isSending"
      :describe="describe"
      @send="send"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * The form editor (`/ds/form`, FDPG-13, lean scope of delivery A): pages 3 to 8 of the data source's form,
 * the basic fields on and off with "Required", own questions added, edited, ordered and retired, "Check for
 * problems" and "Request release". The data source is the one chosen on `/ds`; switching between several is
 * delivery B. Prototype `#/ds/form`.
 */
import FormEditorBasicFields from '@/components/form-editor/FormEditorBasicFields.vue'
import FormEditorElementSettings from '@/components/form-editor/FormEditorElementSettings.vue'
import FormEditorGuideTexts from '@/components/form-editor/FormEditorGuideTexts.vue'
import FormEditorReleaseDialog from '@/components/form-editor/FormEditorReleaseDialog.vue'
import useNotifications from '@/composables/use-notifications'
import { FormEditorSaveError, useFormEditor } from '@/composables/use-form-editor'
import { FormElementType, type IFormElement, type IFormProblem } from '@/types/form-definition.types'
import { RouteName } from '@/types/route-name.enum'
import { basicFieldNameKey, isAnswerable } from '@/utils/configured-form'
import { httpStatus } from '@/utils/data-source-key.util'
import {
  basicFieldsAsQuestions,
  draftChanges,
  EDITOR_ELEMENT_TYPES,
  EDITOR_PAGE_TITLE_KEYS,
  EDITOR_PAGES,
  fieldsPerPage,
  FIELDS_PER_PAGE_WARNING,
  hasBrokenCondition,
  isTypeOfUse,
  moveToPage,
  moveWithinPage,
  newElement,
  releaseMembers,
} from '@/utils/form-editor.util'
import { localizedText } from '@/utils/localized-text.util'
import { ElMessageBox } from 'element-plus'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { onBeforeRouteLeave, useRouter } from 'vue-router'

const { t, locale } = useI18n()
const router = useRouter()
const { showErrorMessage, showSuccessMessage } = useNotifications()
const editor = useFormEditor()

const page = ref<number>(5)
const selected = ref<IFormElement>()
const isStarting = ref(false)
const isChecking = ref(false)
const isSending = ref(false)
const requestOpen = ref(false)

const hasRecord = computed(() => !!editor.dataSource.value?.shortName)
const dataSourceName = computed(() => editor.dataSource.value?.shortName)
/** FDPG-6: the pages of the data source's notes (2) and statements (9), around the pages of its questions. */
const GUIDE_TEXT_PAGES: readonly number[] = [2, 9]
const EDITOR_PAGES_WITH_TEXTS: readonly number[] = [2, ...EDITOR_PAGES, 9]
const isGuideTextPage = computed(() => GUIDE_TEXT_PAGES.includes(page.value))
const guideTexts = ref<InstanceType<typeof FormEditorGuideTexts>>()
const pageTitle = computed(() => `${page.value}. ${t(EDITOR_PAGE_TITLE_KEYS[page.value])}`)
const counts = computed(() =>
  fieldsPerPage(editor.catalogue.value, editor.shownBasicRows.value, editor.shownElements.value),
)
const pageElements = computed(() =>
  editor.shownElements.value.filter((element) => element.page === page.value && !element.retired),
)
const retiredElements = computed(() =>
  editor.shownElements.value.filter((element) => element.page === page.value && element.retired),
)
/** Basic fields asked as questions ("Type of use"): listed with the questions, not among the basic fields. */
const asQuestions = computed(() => basicFieldsAsQuestions(editor.shownElements.value))
const changes = computed(() =>
  draftChanges(
    { basicFields: editor.basicRows.value, elements: editor.elements.value },
    editor.live.value,
    editor.catalogue.value,
  ),
)
const allProblems = computed(() => [
  ...(editor.problems.value?.errors ?? []).map((problem) => ({ level: 'error' as const, problem })),
  ...(editor.problems.value?.warnings ?? []).map((problem) => ({ level: 'warning' as const, problem })),
])
/** "1 error, 2 warnings": each count with its own plural form (vue-i18n's "singular | plural" messages). */
const problemCountText = computed(() => {
  const errors = editor.problems.value?.errors.length ?? 0
  const warnings = editor.problems.value?.warnings.length ?? 0
  return `${t('admin.formEditor_errorCount', { n: errors }, errors)}, ${t('admin.formEditor_warningCount', { n: warnings }, warnings)}`
})
const problemType = computed(() => {
  if (editor.problems.value?.errors.length) {
    return 'error'
  }
  return editor.problems.value?.warnings.length ? 'warning' : 'success'
})
const saveStateText = computed(() => {
  if (editor.isSaving.value || editor.isDirty.value) {
    return t('admin.formEditor_saving')
  }
  return t('admin.formEditor_saved')
})

// Stable keys for the elements while they move and before the API gives them their field id.
const keys = new WeakMap<object, number>()
let nextKey = 1
const keyOf = (element: IFormElement): number => {
  if (!keys.has(element)) {
    keys.set(element, nextKey++)
  }
  return keys.get(element)!
}

const isReleased = (element: IFormElement) => !!element.fieldId && editor.releasedFieldIds.value.has(element.fieldId)

/** "added" or "changed" against the live version, for the badge on the canvas. */
const changeOf = (element: IFormElement): '' | 'Added' | 'Changed' => {
  if (editor.readOnly.value) {
    return ''
  }
  if (changes.value.added.includes(element)) {
    return 'Added'
  }
  return changes.value.changed.includes(element) ? 'Changed' : ''
}

const conditionText = (element: IFormElement) => {
  const elements = editor.shownElements.value
  if (hasBrokenCondition(elements, element)) {
    return t('admin.formEditor_followUpBroken')
  }
  const trigger = elements.find((candidate) => candidate.fieldId === element.condition?.fieldId)
  const answers = (trigger?.options ?? [])
    .filter((option) => option.optionId && element.condition?.optionIds.includes(option.optionId))
    .map((option) => `"${localizedText(option.label, locale.value)}"`)
    .join(', ')
  return t('admin.formEditor_followUpText', {
    question: localizedText(trigger?.label, locale.value),
    answers: answers || '…',
  })
}

const languageName = (language: unknown) =>
  language === 'en' ? t('admin.guide_english') : language === 'de' ? t('admin.guide_german') : String(language)

/** A problem of "Check for problems" in words, with where it is (`admin.formProblem_<code>`). */
const describe = (problem: IFormProblem): string => {
  const element = problem.fieldId
    ? editor.elements.value.find((candidate) => candidate.fieldId === problem.fieldId)
    : undefined
  const params = problem.params ?? {}
  const option = element?.options?.find((candidate) => candidate.optionId === params.optionId)
  const text = t(`admin.formProblem_${problem.code}`, {
    ...params,
    language: languageName(params.language),
    field: params.key ? t(basicFieldNameKey(String(params.key))) : '',
    option: option ? localizedText(option.label, locale.value) : '',
  })
  const where = [
    problem.page ? `${problem.page}. ${t(EDITOR_PAGE_TITLE_KEYS[problem.page] ?? '')}` : '',
    element ? `"${localizedText(element.label, locale.value) || t('admin.formEditor_noLabel')}"` : '',
  ]
    .filter(Boolean)
    .join(', ')
  return where ? `${text} (${where})` : text
}

const pickPage = (pageNumber: number) => {
  page.value = pageNumber
  selected.value = undefined
}

const showProblem = (problem: IFormProblem) => {
  if (problem.page) {
    page.value = problem.page
  }
  const element = editor.elements.value.find((candidate) => candidate.fieldId === problem.fieldId)
  if (element) {
    page.value = element.page
    selected.value = element.retired ? undefined : element
  }
}

const add = (type: FormElementType) => {
  const element = newElement(type, page.value)
  editor.elements.value.push(element)
  // The pushed object is the reactive one the list holds.
  selected.value = editor.elements.value[editor.elements.value.length - 1]
}

const changePage = (target: number) => {
  if (!selected.value) {
    return
  }
  moveToPage(editor.elements.value, selected.value, target)
  page.value = target
}

/**
 * A released question is retired ("Remove from the next version"); a new one leaves the draft (FDPG-9). "Type of
 * use" is always asked, so it is neither.
 */
const removeSelected = () => {
  const element = selected.value
  if (!element || isTypeOfUse(element)) {
    return
  }
  if (isReleased(element)) {
    element.retired = true
  } else {
    editor.elements.value.splice(editor.elements.value.indexOf(element), 1)
  }
  // FDPG-10: the questions of a group that goes stay on the page, outside any group.
  if (element.type === FormElementType.Group) {
    releaseMembers(editor.elements.value, element)
  }
  selected.value = undefined
}

/** The words of a formatted text for the canvas (FDPG-10): tags dropped, spaces collapsed. */
const visibleText = (html: string): string =>
  new DOMParser().parseFromString(html, 'text/html').body.textContent?.replace(/\s+/g, ' ').trim() ?? ''

const askAgain = (element: IFormElement) => {
  element.retired = false
  selected.value = element
}

const start = async () => {
  isStarting.value = true
  try {
    await editor.startDraft()
    page.value = 5
    selected.value = undefined
  } catch (error) {
    console.warn(error)
    showErrorMessage(t('admin.formEditor_startFailed'))
  } finally {
    isStarting.value = false
  }
}

const check = async () => {
  isChecking.value = true
  try {
    await guideTexts.value?.flush()
    await editor.check()
  } catch (error) {
    console.warn(error)
    showErrorMessage(
      error instanceof FormEditorSaveError ? t('admin.formEditor_saveFailed') : t('admin.formEditor_checkFailed'),
    )
  } finally {
    isChecking.value = false
  }
}

const openRequest = async () => {
  isChecking.value = true
  try {
    await guideTexts.value?.flush()
    await editor.check()
    requestOpen.value = true
  } catch (error) {
    console.warn(error)
    showErrorMessage(
      error instanceof FormEditorSaveError ? t('admin.formEditor_saveFailed') : t('admin.formEditor_checkFailed'),
    )
  } finally {
    isChecking.value = false
  }
}

const send = async (note: { de: string; en: string }) => {
  isSending.value = true
  try {
    const version = editor.nextVersion.value
    await editor.requestRelease(note)
    requestOpen.value = false
    selected.value = undefined
    showSuccessMessage(t('admin.formEditor_sent', { version }))
  } catch (error) {
    console.warn(error)
    showErrorMessage(
      httpStatus(error) === 409 ? t('admin.formEditor_requestConflict') : t('admin.formEditor_requestFailed'),
    )
    // A 409 may mean the check found an error after all, or another version waits: show the current state.
    if (httpStatus(error) === 409) {
      requestOpen.value = false
      await editor.load()
    }
  } finally {
    isSending.value = false
  }
}

// An element removed elsewhere (a reload) is no longer selectable.
watch(editor.elements, (elements) => {
  if (selected.value && !elements.includes(selected.value)) {
    selected.value = undefined
  }
})

/** Asks before the page closes with changes the API could not store. */
const confirmLeave = async (): Promise<boolean> => {
  try {
    await ElMessageBox.confirm(t('admin.formEditor_leaveText'), t('admin.formEditor_leaveTitle'), {
      confirmButtonText: t('admin.formEditor_leaveConfirm'),
      cancelButtonText: t('admin.formEditor_leaveStay'),
      type: 'warning',
    })
    return true
  } catch {
    return false
  }
}

// Leaving the page saves what is left first; only a save that fails asks before the changes are lost.
onBeforeRouteLeave(async () => {
  if (!editor.hasUnsavedChanges.value) {
    return true
  }
  try {
    await editor.flush()
    return true
  } catch {
    return confirmLeave()
  }
})

// Closing or reloading the tab cannot wait for a save: it starts the save and lets the browser ask.
const warnBeforeUnload = (event: BeforeUnloadEvent) => {
  if (!editor.hasUnsavedChanges.value) {
    return
  }
  editor.leave()
  event.preventDefault()
  // Older browsers ask only when `returnValue` is set.
  event.returnValue = ''
}

onMounted(() => {
  window.addEventListener('beforeunload', warnBeforeUnload)
  editor.load()
})
onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', warnBeforeUnload)
  editor.leave()
})
</script>

<style lang="scss" scoped>
.form-editor {
  &__header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 24px;
    margin-bottom: 24px;
  }

  &__title {
    font-size: 32px;
    margin: 0 0 8px;
  }

  &__status {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }

  &__save {
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }

  &__actions {
    display: flex;
    gap: 8px;
    flex-shrink: 0;
  }

  &__banner {
    margin-bottom: 12px;
  }

  &__hint {
    margin: 0 0 12px;
    font-size: 13px;
    color: var(--el-text-color-secondary);
    max-width: 75ch;
  }

  &__problems {
    margin: 8px 0;
    padding-left: 20px;

    li {
      margin-bottom: 4px;
    }
  }

  &__grid {
    display: grid;
    grid-template-columns: 220px minmax(0, 1fr) 360px;
    gap: 32px;
    align-items: start;

    &.is-read-only {
      grid-template-columns: 220px minmax(0, 1fr);
    }
  }

  &__pages {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  &__page {
    display: grid;
    grid-template-columns: 24px 1fr auto;
    gap: 8px;
    align-items: center;
    min-height: 40px;
    padding: 4px 8px;
    border: 0;
    border-radius: 4px;
    background: transparent;
    text-align: left;
    cursor: pointer;
    font: inherit;

    &:hover,
    &:focus-visible {
      background: var(--el-fill-color-light);
    }

    &.is-on {
      background: var(--el-color-primary-light-9);
      font-weight: 600;
    }
  }

  &__page-n {
    color: var(--el-text-color-secondary);
  }

  &__page-c {
    font-size: 12px;
    color: var(--el-text-color-secondary);

    &.is-warn {
      color: var(--el-color-warning);
      font-weight: 600;
    }
  }

  &__canvas-title {
    font-size: 20px;
    margin: 0 0 16px;
  }

  &__section {
    font-size: 16px;
    margin: 0 0 8px;
  }

  &__element {
    display: flex;
    flex-direction: column;
    gap: 4px;
    width: 100%;
    padding: 12px;
    border: 0;
    border-bottom: 1px solid var(--el-border-color-lighter);
    background: transparent;
    text-align: left;
    font: inherit;
    color: inherit;

    &:is(button) {
      cursor: pointer;

      &:hover,
      &:focus-visible {
        background: var(--el-fill-color-light);
      }
    }

    &.is-selected {
      background: var(--el-color-primary-light-9);
      box-shadow: inset 3px 0 0 var(--el-color-primary);
    }

    &.is-follow-up {
      padding-left: 32px;
    }

    /* FDPG-10: a question in a group sits indented under it, as in the prototype. */
    &.is-in-group {
      margin-left: 24px;
      width: calc(100% - 24px);
    }

    &.is-group {
      border-left: 3px solid var(--el-border-color-darker);
    }
  }

  &__element-type {
    display: flex;
    gap: 8px;
    align-items: center;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  &__element-text,
  &__has-help {
    font-size: 13px;
    color: var(--el-text-color-secondary);
    white-space: pre-line;
  }

  &__element-options {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    font-size: 13px;
  }

  &__element-condition {
    font-size: 13px;
    color: var(--el-text-color-secondary);

    &.is-broken {
      color: var(--el-color-danger);
    }
  }

  &__retired {
    margin-top: 16px;
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }

  &__palette {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 24px;

    .el-button + .el-button {
      margin-left: 0;
    }
  }
}
</style>
