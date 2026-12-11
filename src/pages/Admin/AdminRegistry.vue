<template>
  <!-- F1: every configured data source with its status (prototype #/admin/registry). MII is not a record. -->
  <div class="admin-registry" data-testid="admin-registry">
    <div class="header">
      <h2 class="title">{{ t('sidebar.registry') }}</h2>
      <el-button type="primary" data-testid="registry-add" @click="router.push({ name: RouteName.AdminRegistryNew })">
        {{ t('admin.registry_add') }}
      </el-button>
    </div>

    <el-table
      :data="dataSources"
      row-key="key"
      stripe
      v-loading="isLoading"
      :empty-text="t('admin.registry_empty')"
      data-testid="registry-table"
    >
      <el-table-column :label="t('admin.registry_key')" width="160">
        <template #default="{ row }">
          <router-link :to="{ name: RouteName.AdminRegistryDetail, params: { key: row.key } }">
            {{ row.key }}
          </router-link>
        </template>
      </el-table-column>
      <el-table-column :label="t('admin.registry_shortName')" prop="shortName" width="180" />
      <el-table-column :label="t('admin.registry_name')" min-width="240">
        <template #default="{ row }">{{ localizedText(row.name, locale) }}</template>
      </el-table-column>
      <el-table-column :label="t('admin.registry_method')" width="120">
        <template #default="{ row }">{{ t(`admin.registry_methodShort_${row.variableMethod}`) }}</template>
      </el-table-column>
      <el-table-column :label="t('admin.registry_hubRecord')" min-width="200">
        <template #default="{ row }">
          <span v-if="!row.hubExternalIdentifier" class="muted">{{ t('admin.registry_byHand') }}</span>
          <template v-else>
            {{ row.hubExternalIdentifier }}
            <div v-if="row.hubWithdrawnAt" class="withdrawn small" :data-testid="`registry-withdrawn-${row.key}`">
              {{ t('admin.registry_withdrawnOn', { date: getLocaleDateString(row.hubWithdrawnAt) }) }}
            </div>
          </template>
        </template>
      </el-table-column>
      <el-table-column :label="t('general.status')" width="140">
        <template #default="{ row }">
          <el-tag size="small" :type="statusTagType(row.status)">
            {{ t(`admin.registry_status_${row.status}`) }}
          </el-tag>
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<script setup lang="ts">
import useNotifications from '@/composables/use-notifications'
import { DataSourceConfigService } from '@/services/data-source-config/data-source-config.service'
import { DataSourceConfigStatus, type IDataSourceConfig } from '@/types/data-source-config.types'
import { RouteName } from '@/types/route-name.enum'
import { getLocaleDateString } from '@/utils/date.util'
import { localizedText } from '@/utils/localized-text.util'
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

const { t, locale } = useI18n()
const router = useRouter()
const { showErrorMessage } = useNotifications()
const service = new DataSourceConfigService()

const dataSources = ref<IDataSourceConfig[]>([])
const isLoading = ref(false)

const statusTagType = (status: DataSourceConfigStatus | undefined) => {
  if (status === DataSourceConfigStatus.Active) {
    return 'success'
  }
  return status === DataSourceConfigStatus.Paused ? 'warning' : 'info'
}

onMounted(async () => {
  isLoading.value = true
  try {
    dataSources.value = await service.getMine()
  } catch (error) {
    console.warn(error)
    showErrorMessage(t('general.errorFetchingData'))
  } finally {
    isLoading.value = false
  }
})
</script>

<style lang="scss" scoped>
@use '@/assets/sass/variable' as *;

.admin-registry {
  .header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 24px;
  }

  .title {
    font-size: 32px;
    margin: 0;
  }

  .muted {
    color: $gray-900;
  }

  .small {
    font-size: 13px;
  }

  .withdrawn {
    color: $error;
  }
}
</style>
