<template>
  <!--
    The free-text part of /ds/variables. The DataSourceAdmin writes the Method C description, or renames the
    "Anything else about the data you need?" field of Method A and B, gives it an optional info text (FDPG-61) and
    says whether it has to be answered.
    Beside it stands the field as researchers see it on page 3.
  -->
  <section
    v-if="settings"
    v-loading="isLoading"
    class="free-text-settings"
    data-testid="free-text-settings"
    :aria-label="t('admin.freeText_title')"
  >
    <h3 class="title">{{ t('admin.freeText_title') }}</h3>
    <p class="lead">{{ t(isMethodC ? 'admin.freeText_leadC' : 'admin.freeText_lead') }}</p>

    <p class="state muted" data-testid="free-text-state">{{ stateText }}</p>

    <el-alert
      v-if="!settings.editable"
      type="info"
      :closable="false"
      show-icon
      class="waiting"
      data-testid="free-text-waiting"
      :title="t('admin.freeText_waiting')"
    />

    <div class="columns">
      <el-form class="form" label-position="top">
        <template v-if="isMethodC">
          <el-form-item :label="t('admin.freeText_descriptionDe')">
            <el-input
              v-model="draft.descriptionDe"
              type="textarea"
              :rows="4"
              :maxlength="DESCRIPTION_MAX_LENGTH"
              :disabled="!settings.editable"
              show-word-limit
              data-testid="free-text-description-de"
            />
          </el-form-item>
          <el-form-item :label="t('admin.freeText_descriptionEn')">
            <el-input
              v-model="draft.descriptionEn"
              type="textarea"
              :rows="4"
              :maxlength="DESCRIPTION_MAX_LENGTH"
              :disabled="!settings.editable"
              show-word-limit
              data-testid="free-text-description-en"
            />
          </el-form-item>
          <p class="muted small">{{ t('admin.freeText_requiredAlways') }}</p>
        </template>

        <template v-else>
          <el-form-item :label="t('admin.freeText_labelDe')">
            <el-input
              v-model="draft.labelDe"
              :maxlength="LABEL_MAX_LENGTH"
              :disabled="!settings.editable"
              data-testid="free-text-label-de"
            />
          </el-form-item>
          <el-form-item :label="t('admin.freeText_labelEn')">
            <el-input
              v-model="draft.labelEn"
              :maxlength="LABEL_MAX_LENGTH"
              :disabled="!settings.editable"
              data-testid="free-text-label-en"
            />
          </el-form-item>
          <p class="muted small">{{ t('admin.freeText_labelHint') }}</p>
          <el-form-item :label="t('admin.freeText_infoDe')">
            <el-input
              v-model="draft.infoDe"
              type="textarea"
              :rows="3"
              :maxlength="DESCRIPTION_MAX_LENGTH"
              :disabled="!settings.editable"
              show-word-limit
              data-testid="free-text-info-de"
            />
          </el-form-item>
          <el-form-item :label="t('admin.freeText_infoEn')">
            <el-input
              v-model="draft.infoEn"
              type="textarea"
              :rows="3"
              :maxlength="DESCRIPTION_MAX_LENGTH"
              :disabled="!settings.editable"
              show-word-limit
              data-testid="free-text-info-en"
            />
          </el-form-item>
          <p class="muted small">{{ t('admin.freeText_infoHint') }}</p>
          <el-form-item>
            <el-checkbox
              v-model="draft.required"
              :disabled="!settings.editable"
              data-testid="free-text-required"
              :label="t('admin.freeText_required')"
            />
          </el-form-item>
        </template>

        <div class="actions">
          <el-button :disabled="!changed || isSaving" data-testid="free-text-undo" @click="undo">
            {{ t('admin.freeText_undo') }}
          </el-button>
          <el-button
            type="primary"
            :disabled="!settings.editable || !changed"
            :loading="isSaving"
            data-testid="free-text-save"
            @click="save"
          >
            {{ t('admin.freeText_save') }}
          </el-button>
        </div>
      </el-form>

      <div class="pane" data-testid="free-text-pane">
        <h4 class="pane__title">{{ t('admin.freeText_paneTitle') }}</h4>
        <VariableFreeTextField :method="settings.variableMethod" :settings="paneSettings" disabled id-suffix="pane" />
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import VariableFreeTextField from '@/components/configured-variables/VariableFreeTextField.vue'
import useNotifications from '@/composables/use-notifications'
import { DataSourceConfigService } from '@/services/data-source-config/data-source-config.service'
import { VariablesSettingsService } from '@/services/form-definition/variables-settings.service'
import { VariableMethod } from '@/types/data-source-config.types'
import type { IVariablesSettings } from '@/types/form-definition.types'
import { VariablesSettingsSource, type IVariablesFreeTextSettings } from '@/types/variables-settings.types'
import { pickDataSourceKey } from '@/utils/data-source-admin-key.util'
import axios from 'axios'
import { computed, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'

/** The API refuses a longer description or info text per language. */
const DESCRIPTION_MAX_LENGTH = 5000

/** A field label is one line; the limit keeps it one. */
const LABEL_MAX_LENGTH = 200

const { t } = useI18n()
const { showErrorMessage, showSuccessMessage } = useNotifications()
const configService = new DataSourceConfigService()
const service = new VariablesSettingsService()

const settings = ref<IVariablesFreeTextSettings | undefined>()
const isLoading = ref(false)
const isSaving = ref(false)

/** What the form shows; "Undo changes" puts the stored settings back into it. */
const draft = reactive({
  descriptionDe: '',
  descriptionEn: '',
  labelDe: '',
  labelEn: '',
  infoDe: '',
  infoEn: '',
  required: false,
})

const isMethodC = computed(() => settings.value?.variableMethod === VariableMethod.C)

const stored = computed(() => ({
  descriptionDe: settings.value?.methodCDescription?.de ?? '',
  descriptionEn: settings.value?.methodCDescription?.en ?? '',
  labelDe: settings.value?.freeTextLabel?.de ?? '',
  labelEn: settings.value?.freeTextLabel?.en ?? '',
  infoDe: settings.value?.freeTextInfo?.de ?? '',
  infoEn: settings.value?.freeTextInfo?.en ?? '',
  required: Boolean(settings.value?.freeTextRequired),
}))

const changed = computed(() => {
  const current = stored.value
  return (
    draft.descriptionDe !== current.descriptionDe ||
    draft.descriptionEn !== current.descriptionEn ||
    draft.labelDe !== current.labelDe ||
    draft.labelEn !== current.labelEn ||
    draft.infoDe !== current.infoDe ||
    draft.infoEn !== current.infoEn ||
    draft.required !== current.required
  )
})

/** The pane shows what the form holds now, so the DataSourceAdmin sees a change before saving it. */
const paneSettings = computed<IVariablesSettings>(() => ({
  methodCDescription: { de: draft.descriptionDe, en: draft.descriptionEn },
  freeTextLabel: { de: draft.labelDe, en: draft.labelEn },
  freeTextInfo: { de: draft.infoDe, en: draft.infoEn },
  freeTextRequired: draft.required,
}))

/** Where the settings stand: in the draft, waiting for Admin, as last released, or not written yet. */
const stateText = computed(() => {
  switch (settings.value?.source) {
    case VariablesSettingsSource.Pending:
      return t('admin.freeText_statePending')
    case VariablesSettingsSource.Released:
      return t('admin.freeText_stateReleased', { version: settings.value.version })
    case VariablesSettingsSource.None:
      return t('admin.freeText_stateNone')
    default:
      return t('admin.freeText_stateDraft')
  }
})

const undo = () => Object.assign(draft, stored.value)

const save = async () => {
  if (!settings.value) {
    return
  }
  isSaving.value = true
  try {
    settings.value = await service.save(settings.value.key, {
      methodCDescription: { de: draft.descriptionDe || undefined, en: draft.descriptionEn || undefined },
      freeTextLabel: { de: draft.labelDe || undefined, en: draft.labelEn || undefined },
      freeTextInfo: { de: draft.infoDe || undefined, en: draft.infoEn || undefined },
      freeTextRequired: draft.required,
    })
    undo()
    showSuccessMessage(t('admin.freeText_saved'))
  } catch (error) {
    const status = axios.isAxiosError(error) ? error.response?.status : undefined
    showErrorMessage(t(status === 409 ? 'admin.freeText_waiting' : 'admin.freeText_saveFailed'))
  } finally {
    isSaving.value = false
  }
}

onMounted(async () => {
  isLoading.value = true
  try {
    const key = pickDataSourceKey((await configService.getMine()).map((item) => item.key))
    if (!key) {
      return
    }
    settings.value = await service.get(key)
    undo()
  } catch {
    showErrorMessage(t('general.errorFetchingData'))
  } finally {
    isLoading.value = false
  }
})
</script>

<style lang="scss" scoped>
@use '@/assets/sass/variable' as *;

.free-text-settings {
  margin-top: 32px;
  border-top: 1px solid $gray-500;
  padding-top: 16px;

  .title {
    margin: 0;
  }

  .lead {
    margin: 8px 0 8px;
  }

  .muted {
    color: $gray-900;
  }

  .small {
    font-size: 12px;
  }

  .state {
    margin: 0 0 12px;
  }

  .waiting {
    margin-bottom: 16px;
  }

  .columns {
    display: flex;
    gap: 32px;
    flex-wrap: wrap;
    align-items: flex-start;
  }

  .form {
    flex: 1 1 360px;
  }

  .pane {
    flex: 1 1 320px;
    background: $gray-300;
    border-radius: 4px;
    padding: 16px;

    &__title {
      margin: 0;
    }
  }

  .actions {
    display: flex;
    gap: 8px;
  }
}
</style>
