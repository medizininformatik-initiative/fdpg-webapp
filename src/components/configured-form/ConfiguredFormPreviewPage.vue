<template>
  <div class="configured-form-preview-page" v-loading="isLoading" data-testid="configured-form-preview-page">
    <h2 class="title">
      {{ t('admin.formPreview_title') }}
      <span v-if="key" class="key">{{ key }}</span>
    </h2>

    <div v-if="choosesHere && options.length > 1" class="switch">
      <span>{{ t('general.dataSource') }}</span>
      <el-select
        :model-value="key"
        :aria-label="t('general.dataSource')"
        class="switch__select"
        data-testid="configured-form-preview-source"
        @update:model-value="choose"
      >
        <el-option v-for="option in options" :key="option.key" :label="option.label" :value="option.key" />
      </el-select>
    </div>

    <div v-if="versions.length > 0" class="switch">
      <el-radio-group
        v-model="formId"
        :aria-label="t('admin.formPreview_version')"
        data-testid="configured-form-preview-version"
      >
        <el-radio-button v-for="version in versions" :key="version.id" :value="version.id">
          {{ version.label }}
        </el-radio-button>
      </el-radio-group>
    </div>

    <el-empty v-if="!isLoading && loadFailed" :description="t('general.errorFetchingData')" />
    <el-empty
      v-else-if="!isLoading && !form"
      data-testid="configured-form-preview-no-draft"
      :description="t(choosesHere ? 'admin.formPreview_nothingToShow' : 'admin.formPreview_noDraft')"
    />
    <ConfiguredFormPreview
      v-else-if="form"
      :key="form._id"
      v-model:page="page"
      :form="form"
      :catalogue="catalogue"
      :variable-method="variableMethod"
      :data-source-label="sourceLabel"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * "Preview as researcher" (FDPG-17), at `/ds/preview`: the version researchers see now, the one waiting for
 * release, or the open draft. It opens on the newest of them. The data source is the one chosen on `/ds`. Admin and the FDPG office have no `/ds` and choose it here, among every data source.
 */
import ConfiguredFormPreview from '@/components/configured-form/ConfiguredFormPreview.vue'
import useNotifications from '@/composables/use-notifications'
import { DataSourceConfigService } from '@/services/data-source-config/data-source-config.service'
import { FormDefinitionService } from '@/services/form-definition/form-definition.service'
import type { VariableMethod } from '@/types/data-source-config.types'
import { FormDefinitionState, type IBasicField, type IFormDefinition } from '@/types/form-definition.types'
import { pickDataSourceKey, SELECTED_DATA_SOURCE_STORAGE } from '@/utils/data-source-admin-key.util'
import { isDataSourceAdminSelected } from '@/utils/user.util'
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const { showErrorMessage } = useNotifications()
const dataSources = new DataSourceConfigService()
const forms = new FormDefinitionService()

const choosesHere = !isDataSourceAdminSelected()
const options = ref<{ key: string; label: string; variableMethod?: VariableMethod }[]>([])
const key = ref<string | undefined>()
/** The forms there are to preview, oldest first: live, waiting, draft. */
const previewForms = ref<IFormDefinition[]>([])
const formId = ref<string | undefined>()
const form = computed(() => previewForms.value.find((candidate) => candidate._id === formId.value))
const page = ref(3)
const catalogue = ref<IBasicField[]>([])
/** It decides what page 3's free-text field asks for. The FDPG office may not open a single record, only the list. */
const variableMethod = computed(() => options.value.find((option) => option.key === key.value)?.variableMethod)
/** The data source's name for its line on page 9. */
const sourceLabel = computed(() => options.value.find((option) => option.key === key.value)?.label ?? key.value ?? '')
const isLoading = ref(false)
const loadFailed = ref(false)

const versions = computed(() => {
  const live = previewForms.value.find((candidate) => candidate.state === FormDefinitionState.Released)?.version ?? 0
  return previewForms.value.map(({ _id: id, state }) => {
    if (state === FormDefinitionState.Released) {
      return { id, label: t('admin.formPreview_live', { version: live }) }
    }
    // The waiting version gets its number with the release: the next one.
    return state === FormDefinitionState.Pending
      ? { id, label: t('admin.formPreview_waiting', { version: live + 1 }) }
      : { id, label: t('admin.formPreview_draft') }
  })
})

const open = async (chosen: string) => {
  key.value = chosen
  previewForms.value = []
  loadFailed.value = false
  isLoading.value = true
  try {
    const found = await forms.getPreviewForms(chosen)
    // Another data source may have been chosen while this one was loading.
    if (key.value === chosen) {
      previewForms.value = found
      formId.value = found[found.length - 1]?._id
    }
  } catch {
    if (key.value === chosen) {
      fail()
    }
  } finally {
    if (key.value === chosen) {
      isLoading.value = false
    }
  }
}

const choose = (chosen: string) => {
  localStorage.setItem(SELECTED_DATA_SOURCE_STORAGE, chosen)
  return open(chosen)
}

const fail = () => {
  loadFailed.value = true
  showErrorMessage(t('general.errorFetchingData'))
}

onMounted(async () => {
  isLoading.value = true
  try {
    const sources = await dataSources.getMine()
    options.value = sources.map((item) => ({
      key: item.key,
      label: item.shortName || item.key,
      variableMethod: item.variableMethod,
    }))
    catalogue.value = await forms.getBasicFields()
  } catch {
    isLoading.value = false
    fail()
    return
  }
  const first = pickDataSourceKey(options.value.map((item) => item.key))
  if (first) {
    await open(first)
  } else {
    isLoading.value = false
  }
})
</script>

<style lang="scss" scoped>
.configured-form-preview-page .title {
  font-size: 32px;
  margin-top: 0;
  margin-bottom: 8px;

  .key {
    font-size: 16px;
    color: var(--el-text-color-secondary);
    margin-left: 12px;
  }
}

.configured-form-preview-page .switch {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;

  &__select {
    width: 260px;
  }
}
</style>
