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
      <el-table-column :label="t('admin.registry_dataHolders')" min-width="200">
        <!-- FDPG-26: the data holders of each data source; two names, then a count, with every name in the tooltip -->
        <template #default="{ row }">
          <span v-if="!holdersOf(row).length" class="muted" :data-testid="`registry-holders-${row.key}`">
            {{ t('admin.registry_noDataHolder') }}
          </span>
          <ul
            v-else
            class="holders"
            :title="
              holdersOf(row)
                .map((holder) => holder.name)
                .join(', ')
            "
            :data-testid="`registry-holders-${row.key}`"
          >
            <li v-for="holder in holdersOf(row).slice(0, SHOWN_HOLDERS)" :key="holder.id">{{ holder.name }}</li>
            <li v-if="holdersOf(row).length > SHOWN_HOLDERS" class="muted small">
              {{ t('admin.registry_moreDataHolders', { count: holdersOf(row).length - SHOWN_HOLDERS }) }}
            </li>
          </ul>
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
import { DataHolderService } from '@/services/data-holder/data-holder.service'
import { DataSourceConfigService } from '@/services/data-source-config/data-source-config.service'
import type { IDataHolder } from '@/types/data-holder.types'
import { DataSourceConfigStatus, type IDataSourceConfig } from '@/types/data-source-config.types'
import { RouteName } from '@/types/route-name.enum'
import { getLocaleDateString } from '@/utils/date.util'
import { localizedText } from '@/utils/localized-text.util'
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

const { t, locale } = useI18n()
const router = useRouter()
const { showErrorMessage } = useNotifications()
const service = new DataSourceConfigService()
const dataHolderService = new DataHolderService()

/** How many data-holder names a row lists before it gives the rest as a count. */
const SHOWN_HOLDERS = 2

const dataSources = ref<IDataSourceConfig[]>([])
const dataHolders = ref<IDataHolder[]>([])
const isLoading = ref(false)

const holderNameById = computed(
  () => new Map(dataHolders.value.map((holder) => [holder._id, localizedText(holder.name, locale.value)])),
)

/**
 * The data holders of a data source, the first one first, each once. A holder missing from the list
 * (the list failed to load) shows its id, as the detail page does.
 */
const holdersOf = (dataSource: IDataSourceConfig): { id: string; name: string }[] => {
  const ids = [dataSource.firstDataHolderId, ...(dataSource.dataHolderIds ?? [])].filter((id): id is string => !!id)
  return [...new Set(ids)].map((id) => ({ id, name: holderNameById.value.get(id) || id }))
}

const statusTagType = (status: DataSourceConfigStatus | undefined) => {
  if (status === DataSourceConfigStatus.Active) {
    return 'success'
  }
  return status === DataSourceConfigStatus.Paused ? 'warning' : 'info'
}

onMounted(async () => {
  isLoading.value = true
  const [sources, holders] = await Promise.allSettled([service.getMine(), dataHolderService.getAll()])
  if (sources.status === 'fulfilled') {
    dataSources.value = sources.value
  }
  // Without the data-holder list the table still shows; the data-holder column falls back to the ids.
  if (holders.status === 'fulfilled') {
    dataHolders.value = holders.value
  }
  const failures = [sources, holders].filter((result): result is PromiseRejectedResult => result.status === 'rejected')
  if (failures.length) {
    failures.forEach((failure) => console.warn(failure.reason))
    showErrorMessage(t('general.errorFetchingData'))
  }
  isLoading.value = false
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

  .holders {
    list-style: none;
    margin: 0;
    padding: 0;
  }
}
</style>
