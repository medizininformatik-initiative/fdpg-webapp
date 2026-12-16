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

    <el-empty v-if="!isLoading && loadFailed" :description="t('general.errorFetchingData')" />
    <el-empty
      v-else-if="!isLoading && !form"
      data-testid="configured-form-preview-no-draft"
      :description="t(choosesHere ? 'admin.formPreview_nothingToShow' : 'admin.formPreview_noDraft')"
    />
    <ConfiguredFormPreview
      v-else-if="form"
      :key="form._id"
      :form="form"
      :catalogue="catalogue"
      :variable-method="variableMethod"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * "Preview as researcher" of the data source's open draft (FDPG-17), at `/ds/preview`. The data source is the
 * one chosen on `/ds`. Admin and the FDPG office have no `/ds` and choose it here, among every data source.
 */
import ConfiguredFormPreview from '@/components/configured-form/ConfiguredFormPreview.vue'
import useNotifications from '@/composables/use-notifications'
import { DataSourceConfigService } from '@/services/data-source-config/data-source-config.service'
import { FormDefinitionService } from '@/services/form-definition/form-definition.service'
import type { VariableMethod } from '@/types/data-source-config.types'
import type { IBasicField, IFormDefinition } from '@/types/form-definition.types'
import { pickDataSourceKey, SELECTED_DATA_SOURCE_STORAGE } from '@/utils/data-source-admin-key.util'
import { isDataSourceAdminSelected } from '@/utils/user.util'
import axios from 'axios'
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const { showErrorMessage } = useNotifications()
const dataSources = new DataSourceConfigService()
const forms = new FormDefinitionService()

const choosesHere = !isDataSourceAdminSelected()
const options = ref<{ key: string; label: string; variableMethod?: VariableMethod }[]>([])
const key = ref<string | undefined>()
const form = ref<IFormDefinition | undefined>()
const catalogue = ref<IBasicField[]>([])
/** It decides what page 3's free-text field asks for. The FDPG office may not open a single record, only the list. */
const variableMethod = computed(() => options.value.find((option) => option.key === key.value)?.variableMethod)
const isLoading = ref(false)
const loadFailed = ref(false)

const open = async (chosen: string) => {
  key.value = chosen
  form.value = undefined
  loadFailed.value = false
  isLoading.value = true
  try {
    const draft = await forms.getDraft(chosen)
    // Another data source may have been chosen while this one was loading.
    if (key.value === chosen) {
      form.value = draft
    }
  } catch (error) {
    // 404: the data source has no draft; the page says so.
    if (key.value === chosen && !(axios.isAxiosError(error) && error.response?.status === 404)) {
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
