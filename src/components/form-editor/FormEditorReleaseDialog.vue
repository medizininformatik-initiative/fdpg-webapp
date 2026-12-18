<template>
  <el-dialog
    class="fdpg-input-frame"
    v-model="open"
    :title="t('admin.formEditor_requestTitle', { version: nextVersion })"
    width="680px"
    append-to-body
    data-testid="form-editor-request-dialog"
  >
    <h3 class="form-editor-request__h">
      {{
        liveVersion
          ? t('admin.formEditor_changesAgainst', { version: liveVersion })
          : t('admin.formEditor_changesAgainstEmpty')
      }}
    </h3>
    <ul class="form-editor-request__changes" data-testid="form-editor-request-changes">
      <li v-if="changes.added.length">
        <el-tag size="small" type="success">{{ t('admin.formEditor_changeAdded') }}</el-tag>
        {{ labels(changes.added) }}
      </li>
      <li v-if="changes.changed.length">
        <el-tag size="small">{{ t('admin.formEditor_changeChanged') }}</el-tag>
        {{ labels(changes.changed) }}
      </li>
      <li v-if="changes.askedAgain.length">
        <el-tag size="small">{{ t('admin.formEditor_changeAskedAgain') }}</el-tag>
        {{ labels(changes.askedAgain) }}
      </li>
      <li v-if="changes.retired.length">
        <el-tag size="small" type="info">{{ t('admin.formEditor_changeRetired') }}</el-tag>
        {{ labels(changes.retired) }}
      </li>
      <li v-if="liveVersion && changes.basicFields.length">
        <strong>{{ t('admin.formEditor_basicFieldsShort') }}:</strong>
        {{ changes.basicFields.map(basicFieldState).join('; ') }}
      </li>
      <li v-if="!liveVersion">
        <strong>{{ t('admin.formEditor_basicFieldsShort') }}:</strong>
        {{ t('admin.formEditor_basicFieldsOn', { n: basicFieldsOn }) }}
      </li>
      <li v-if="liveVersion && hasNoChanges(changes)">{{ t('admin.formEditor_noChanges') }}</li>
    </ul>
    <p class="form-editor-request__hint">{{ t('admin.formEditor_requestKeepVersion') }}</p>

    <el-alert
      v-if="errors.length"
      type="error"
      :closable="false"
      show-icon
      :title="t('admin.formEditor_requestBlocked', { n: errors.length }, errors.length)"
      data-testid="form-editor-request-errors"
    >
      <ul class="form-editor-request__errors">
        <li v-for="(problem, index) in errors" :key="index">{{ describe(problem) }}</li>
      </ul>
    </el-alert>

    <h3 class="form-editor-request__h">{{ t('admin.formEditor_changeNote') }}</h3>
    <div class="form-editor-request__pair">
      <el-input
        v-model="note.de"
        type="textarea"
        :rows="2"
        :aria-label="`${t('admin.formEditor_changeNote')} (${t('admin.guide_german')})`"
        :placeholder="t('admin.guide_german')"
        data-testid="form-editor-note-de"
      />
      <el-input
        v-model="note.en"
        type="textarea"
        :rows="2"
        :aria-label="`${t('admin.formEditor_changeNote')} (${t('admin.guide_english')})`"
        :placeholder="t('admin.guide_english')"
        data-testid="form-editor-note-en"
      />
    </div>
    <p v-if="!noteComplete" class="form-editor-request__hint">{{ t('admin.formEditor_changeNoteBoth') }}</p>

    <template #footer>
      <el-button @click="open = false">{{ t('general.cancel') }}</el-button>
      <el-button
        type="primary"
        :disabled="errors.length > 0 || !noteComplete || sending"
        :loading="sending"
        data-testid="form-editor-send"
        @click="emit('send', { de: note.de, en: note.en })"
      >
        {{ t('admin.formEditor_send') }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
/**
 * "Request release" (FDPG-13): what changed against the live version, the errors that block the request, and
 * the change note in German and English. "Send to Admin" creates FDPG-60's release request. Moving open drafts
 * to the new version is FDPG-20 (delivery B), so no count of them is shown.
 */
import type { IBasicFieldSetting, IFormElement, IFormProblem } from '@/types/form-definition.types'
import { hasNoChanges, type IDraftChanges } from '@/utils/form-editor.util'
import { basicFieldNameKey } from '@/utils/configured-form'
import { localizedText } from '@/utils/localized-text.util'
import { computed, reactive, watch } from 'vue'
import { useI18n } from 'vue-i18n'

const open = defineModel<boolean>({ required: true })
defineProps<{
  nextVersion: number
  liveVersion?: number
  changes: IDraftChanges
  basicFieldsOn: number
  errors: IFormProblem[]
  sending: boolean
  describe: (problem: IFormProblem) => string
}>()
const emit = defineEmits<{ send: [note: { de: string; en: string }] }>()

const { t, locale } = useI18n()

const note = reactive({ de: '', en: '' })
/** The brief asks for the note in both languages; the API takes one, so the editor asks for both. */
const noteComplete = computed(() => !!note.de.trim() && !!note.en.trim())

watch(open, (isOpen) => {
  if (isOpen) {
    note.de = ''
    note.en = ''
  }
})

const labels = (elements: IFormElement[]) =>
  elements.map((element) => localizedText(element.label, locale.value) || t('admin.formEditor_noLabel')).join('; ')

const basicFieldState = (row: IBasicFieldSetting) => {
  const state = !row.enabled
    ? t('admin.formEditor_basicStateOff')
    : row.required
      ? t('admin.formEditor_basicStateRequired')
      : t('admin.formEditor_basicStateOn')
  return `${t(basicFieldNameKey(row.key))}: ${state}`
}
</script>

<style lang="scss" scoped>
.form-editor-request {
  &__h {
    font-size: 15px;
    margin: 16px 0 8px;

    &:first-child {
      margin-top: 0;
    }
  }

  &__changes {
    margin: 0;
    padding-left: 20px;

    li {
      margin-bottom: 4px;
    }
  }

  &__errors {
    margin: 4px 0 0;
    padding-left: 20px;
  }

  &__pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }

  &__hint {
    margin: 8px 0 0;
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }
}
</style>
