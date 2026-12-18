<template>
  <!-- FDPG-57: the DataSourceAdmin's page "Data holders" (prototype #/ds/holders). It works on the data source chosen
    on "My data source". There is no separate page "People": people are assigned here. -->
  <div class="data-source-admin-holders fdpg-input-frame" data-testid="data-source-admin-holders" v-loading="isLoading">
    <DataSourceHolderManager v-if="dataSourceKey" :data-source-key="dataSourceKey" />
    <template v-else-if="!isLoading">
      <h2 class="title">{{ t('admin.dsHolders_title') }}</h2>
      <el-empty
        :description="loadFailed ? t('general.errorFetchingData') : t('admin.dsHolders_noDataSourceYet')"
        data-testid="data-source-admin-holders-empty"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import DataSourceHolderManager from '@/components/data-holder/DataSourceHolderManager.vue'
import { DataSourceConfigService } from '@/services/data-source-config/data-source-config.service'
import { pickDataSourceKey } from '@/utils/data-source-admin-key.util'
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const service = new DataSourceConfigService()

const dataSourceKey = ref<string | undefined>(undefined)
const isLoading = ref(false)
const loadFailed = ref(false)

onMounted(async () => {
  isLoading.value = true
  try {
    const mine = await service.getMine()
    const key = pickDataSourceKey(mine.map((item) => item.key))
    // A key without a record has only `key`: Admin has not created the data source yet.
    dataSourceKey.value = mine.find((item) => item.key === key)?.shortName ? key : undefined
  } catch (error) {
    console.warn(error)
    loadFailed.value = true
  } finally {
    isLoading.value = false
  }
})
</script>

<style lang="scss" scoped>
.data-source-admin-holders .title {
  font-size: 32px;
  margin-top: 0;
}
</style>
