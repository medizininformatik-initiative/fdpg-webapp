<template>
  <div class="configured-form-preview-page" v-loading="isLoading" data-testid="configured-form-preview-page">
    <h2 class="title">
      {{ t('admin.formPreview_title') }}
      <span v-if="key" class="key">{{ key }}</span>
    </h2>

    <el-empty v-if="!isLoading && loadFailed" :description="t('general.errorFetchingData')" />
    <el-empty
      v-else-if="!isLoading && !form"
      data-testid="configured-form-preview-no-draft"
      :description="t('admin.formPreview_noDraft')"
    />
    <ConfiguredFormPreview
      v-else-if="form"
      :form="form"
      :catalogue="catalogue"
      :variable-method="variableMethod"
    />
  </div>
</template>

<script setup lang="ts">
/**
 * "Preview as researcher" of the data source's open draft (FDPG-17), at `/ds/preview`. The data source is the
 * one chosen on `/ds`. Until the form editor (FDPG-13) embeds the preview, this page is where it can be seen.
 */
import ConfiguredFormPreview from '@/components/configured-form/ConfiguredFormPreview.vue'
import useNotifications from '@/composables/use-notifications'
import { DataSourceConfigService } from '@/services/data-source-config/data-source-config.service'
import { FormDefinitionService } from '@/services/form-definition/form-definition.service'
import type { VariableMethod } from '@/types/data-source-config.types'
import type { IBasicField, IFormDefinition } from '@/types/form-definition.types'
import { pickDataSourceKey } from '@/utils/data-source-admin-key.util'
import axios from 'axios'
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const { showErrorMessage } = useNotifications()
const dataSources = new DataSourceConfigService()
const forms = new FormDefinitionService()

const key = ref<string | undefined>()
const form = ref<IFormDefinition | undefined>()
const catalogue = ref<IBasicField[]>([])
const variableMethod = ref<VariableMethod | undefined>()
const isLoading = ref(false)
const loadFailed = ref(false)

onMounted(async () => {
  isLoading.value = true
  try {
    key.value = pickDataSourceKey((await dataSources.getMine()).map((item) => item.key))
    if (!key.value) {
      return
    }
    catalogue.value = await forms.getBasicFields()
    variableMethod.value = (await dataSources.getOne(key.value)).variableMethod
    form.value = await forms.getDraft(key.value)
  } catch (error) {
    // 404: the data source has no draft yet; the page says so.
    if (!(axios.isAxiosError(error) && error.response?.status === 404)) {
      loadFailed.value = true
      showErrorMessage(t('general.errorFetchingData'))
    }
  } finally {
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
</style>
