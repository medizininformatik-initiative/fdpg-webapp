<template>
  <!-- F1: Admin synchronises and approves Health Study Hub records (prototype #/admin/hub). -->
  <div class="admin-records fdpg-input-frame" data-testid="admin-records">
    <div class="header">
      <h2 class="title">{{ t('sidebar.records') }}</h2>
      <p class="lead">{{ t('admin.records_lead') }}</p>
    </div>

    <div class="controls-row">
      <el-input
        v-model="searchQuery"
        :placeholder="t('general.search')"
        :aria-label="t('general.search')"
        :suffix-icon="Search"
        clearable
        class="search-input"
        data-testid="records-search"
        @input="onSearchChange"
      />
      <el-button
        type="primary"
        :disabled="isLoading || isSyncing"
        :loading="isSyncing"
        data-testid="records-sync"
        @click="triggerSync"
      >
        {{ t('general.syncDataSources') }}
      </el-button>
    </div>

    <el-alert
      v-if="isSyncing"
      class="sync-alert"
      :title="t('general.syncInProgress')"
      type="info"
      :closable="false"
      show-icon
    />

    <el-table
      :data="records"
      row-key="_id"
      stripe
      v-loading="isLoading"
      :empty-text="t('admin.records_empty')"
      data-testid="records-table"
      @sort-change="onSortChange"
      @filter-change="onFilterChange"
    >
      <el-table-column type="expand">
        <template #default="{ row }">
          <dl class="details" :data-testid="`record-details-${row.externalIdentifier}`">
            <dt>{{ t('general.descriptions') }}</dt>
            <dd>
              <div v-for="description in row.descriptions" :key="description.language">
                <strong>{{ description.language }}:</strong> {{ description.value }}
              </div>
            </dd>
            <template v-if="!row.withdrawnAt">
              <dt>{{ t('admin.records_keywords') }}</dt>
              <dd>{{ (row.keywords ?? []).join(', ') || '–' }}</dd>
              <dt>{{ t('admin.records_contributorsInHub') }}</dt>
              <dd>
                <span v-if="!(row.contributorOrganisations ?? []).length">
                  {{ t('admin.records_noContributors') }}
                </span>
                <div v-for="contributor in row.contributorOrganisations" :key="contributor.name">
                  {{ contributor.name }}
                  <span v-if="contributor.role" class="muted">({{ contributor.role }})</span>
                </div>
              </dd>
            </template>
            <dt>{{ t('general.collection') }}</dt>
            <dd>{{ row.collection }}</dd>
            <dt>{{ t('admin.records_recordType') }}</dt>
            <dd>{{ row.classification }}</dd>
            <template v-if="row.approvalDate">
              <dt>{{ t('general.approvalDate') }}</dt>
              <dd>{{ getLocaleDateTimeString(row.approvalDate) }}</dd>
            </template>
            <template v-if="row.withdrawnAt">
              <dt>{{ t('admin.records_withdrawnOn') }}</dt>
              <dd>{{ getLocaleDateTimeString(row.withdrawnAt) }}</dd>
            </template>
          </dl>
        </template>
      </el-table-column>

      <el-table-column
        prop="externalIdentifier"
        :label="t('general.externalIdentifier')"
        width="190"
        sortable="custom"
      />

      <el-table-column prop="title" :label="t('general.title')" min-width="260" sortable="custom">
        <template #default="{ row }">
          {{ getTitleByLanguage(row, locale) }}
          <div v-if="row.externalIdentifier === DIFE_HUB_RECORD" class="muted small">
            {{ t('admin.records_recordBehindDife') }}
          </div>
          <div v-else-if="row.externalIdentifier === MII_HUB_RECORD" class="muted small">
            {{ t('admin.records_recordOfMii') }}
          </div>
        </template>
      </el-table-column>

      <el-table-column
        prop="status"
        width="170"
        column-key="status"
        :filters="[
          { text: t('general.pending'), value: DataSourceStatus.PENDING },
          { text: t('general.approved'), value: DataSourceStatus.APPROVED },
        ]"
        :filter-multiple="false"
      >
        <template #header>
          <span>{{ t('general.status') }}</span>
          <el-icon class="filter-icon"><Filter /></el-icon>
        </template>
        <template #default="{ row }">
          <el-tag
            v-if="row.withdrawnAt"
            type="danger"
            size="small"
            :data-testid="`withdrawn-${row.externalIdentifier}`"
          >
            {{ t('admin.records_withdrawn') }}
          </el-tag>
          <el-tag v-else :type="row.status === DataSourceStatus.APPROVED ? 'success' : 'warning'" size="small">
            {{ row.status === DataSourceStatus.APPROVED ? t('general.approved') : t('general.pending') }}
          </el-tag>
        </template>
      </el-table-column>

      <el-table-column :label="t('admin.records_dataHolders')" min-width="200">
        <template #default="{ row }">
          <span v-if="row.status === DataSourceStatus.PENDING" class="muted">{{ t('admin.records_toChoose') }}</span>
          <span v-else>{{ holderNames(row.dataHolderIds) || '–' }}</span>
        </template>
      </el-table-column>

      <el-table-column :label="t('admin.records_dataSource')" width="220">
        <template #default="{ row }">
          <template v-if="configByRecord.get(row.externalIdentifier)">
            <router-link
              :to="{
                name: RouteName.AdminRegistryDetail,
                params: { key: configByRecord.get(row.externalIdentifier)!.key },
              }"
            >
              {{ configByRecord.get(row.externalIdentifier)!.key }}
            </router-link>
            <el-tag size="small" class="state-tag" :type="statusTagType(configByRecord.get(row.externalIdentifier)!)">
              {{ t(`admin.registry_status_${configByRecord.get(row.externalIdentifier)!.status}`) }}
            </el-tag>
          </template>
          <el-button
            v-else-if="canCreateDataSource(row)"
            link
            type="primary"
            :data-testid="`create-data-source-${row.externalIdentifier}`"
            @click="openNewDataSource(row.externalIdentifier)"
          >
            {{ t('admin.records_createDataSource') }}
          </el-button>
          <span v-else class="muted">–</span>
        </template>
      </el-table-column>

      <el-table-column fixed="right" :label="t('general.operations')" width="100">
        <template #default="{ row }">
          <!-- N2: MII stays built into FDPG; its record is never approved (the API refuses it too). -->
          <el-button
            v-if="row.status === DataSourceStatus.PENDING && !row.withdrawnAt && row.externalIdentifier !== MII_HUB_RECORD"
            type="success"
            link
            :icon="Check"
            :aria-label="t('admin.records_approve')"
            :data-testid="`approve-${row.externalIdentifier}`"
            @click="recordToApprove = row"
          />
        </template>
      </el-table-column>
    </el-table>

    <div class="pagination-container">
      <el-pagination
        v-model:current-page="page"
        :page-size="pageSize"
        :total="total"
        layout="total, prev, pager, next"
        @current-change="loadRecords"
      />
    </div>

    <HubRecordApproveDialog
      :record="recordToApprove"
      :data-holders="dataHolders"
      @close="recordToApprove = null"
      @holder-added="onHolderAdded"
      @approved="onApproved"
    />
  </div>
</template>

<script setup lang="ts">
import HubRecordApproveDialog from '@/components/Admin/HubRecordApproveDialog.vue'
import useNotifications from '@/composables/use-notifications'
import { DataHolderService } from '@/services/data-holder/data-holder.service'
import { DataSourceConfigService } from '@/services/data-source-config/data-source-config.service'
import { DataSourceService } from '@/services/data-source/data-source.service'
import type { IDataHolder } from '@/types/data-holder.types'
import { DataSourceConfigStatus, type IDataSourceConfig } from '@/types/data-source-config.types'
import {
  DataSourceSortField,
  DataSourceStatus,
  getTitleByLanguage,
  SortOrder,
  type IDataSource,
} from '@/types/data-source.types'
import { RouteName } from '@/types/route-name.enum'
import { DIFE_HUB_RECORD, MII_HUB_RECORD } from '@/utils/data-source-key.util'
import { getLocaleDateTimeString } from '@/utils/date.util'
import { localizedText } from '@/utils/localized-text.util'
import { Check, Filter, Search } from '@element-plus/icons-vue'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

const SYNC_POLL_MS = 5000

const { t, locale } = useI18n()
const router = useRouter()
const { showErrorMessage, showSuccessMessage } = useNotifications()
const dataSourceService = new DataSourceService()
const dataHolderService = new DataHolderService()
const dataSourceConfigService = new DataSourceConfigService()

const records = ref<IDataSource[]>([])
const dataHolders = ref<IDataHolder[]>([])
const configs = ref<IDataSourceConfig[]>([])
const isLoading = ref(false)
const isSyncing = ref(false)
const searchQuery = ref('')
const statusFilter = ref<DataSourceStatus | undefined>(undefined)
const sortBy = ref<DataSourceSortField | undefined>(undefined)
const sortOrder = ref<SortOrder>(SortOrder.ASC)
const page = ref(1)
const pageSize = 20
const total = ref(0)
const recordToApprove = ref<IDataSource | null>(null)

let searchTimeout: ReturnType<typeof setTimeout> | null = null
let syncInterval: ReturnType<typeof setInterval> | null = null

/** The data source made from each Hub record, by the record's external identifier. */
const configByRecord = computed(
  () =>
    new Map(
      configs.value
        .filter((config) => config.hubExternalIdentifier)
        .map((config) => [config.hubExternalIdentifier as string, config]),
    ),
)

const holderNames = (ids: string[] | undefined): string =>
  (ids ?? [])
    .map((id) => dataHolders.value.find((holder) => holder._id === id))
    .filter((holder): holder is IDataHolder => !!holder)
    .map((holder) => localizedText(holder.name, locale.value))
    .join(', ')

/** An approved record still in the Hub, without a data source, and not the MII record. */
const canCreateDataSource = (record: IDataSource): boolean =>
  record.status === DataSourceStatus.APPROVED &&
  !record.withdrawnAt &&
  record.externalIdentifier !== MII_HUB_RECORD &&
  !configByRecord.value.has(record.externalIdentifier)

const statusTagType = (config: IDataSourceConfig) => {
  if (config.status === DataSourceConfigStatus.Active) {
    return 'success'
  }
  return config.status === DataSourceConfigStatus.Paused ? 'warning' : 'info'
}

const loadRecords = async () => {
  isLoading.value = true
  try {
    const result = await dataSourceService.searchOverview({
      query: searchQuery.value.trim() || undefined,
      status: statusFilter.value,
      page: page.value,
      pageSize,
      sortBy: sortBy.value,
      sortOrder: sortOrder.value,
      language: locale.value,
    })
    records.value = result.data
    total.value = result.total
  } catch (error) {
    console.warn(error)
    showErrorMessage(t('general.errorFetchingData'))
  } finally {
    isLoading.value = false
  }
}

const loadListsBeside = async () => {
  try {
    const [holders, dataSources] = await Promise.all([dataHolderService.getAll(), dataSourceConfigService.getMine()])
    dataHolders.value = holders
    configs.value = dataSources
  } catch (error) {
    console.warn(error)
    showErrorMessage(t('general.errorFetchingData'))
  }
}

const onSearchChange = () => {
  if (searchTimeout) {
    clearTimeout(searchTimeout)
  }
  searchTimeout = setTimeout(() => {
    page.value = 1
    loadRecords()
  }, 500)
}

const onSortChange = ({ prop, order }: { prop: string; order: string | null }) => {
  const fields: Record<string, DataSourceSortField> = {
    externalIdentifier: DataSourceSortField.EXTERNAL_IDENTIFIER,
    title: DataSourceSortField.TITLE,
  }
  sortBy.value = order ? fields[prop] : undefined
  sortOrder.value = order === 'descending' ? SortOrder.DESC : SortOrder.ASC
  page.value = 1
  loadRecords()
}

const onFilterChange = (filters: Record<string, string[]>) => {
  statusFilter.value = (filters.status?.[0] as DataSourceStatus | undefined) ?? undefined
  page.value = 1
  loadRecords()
}

const stopSyncPolling = () => {
  if (syncInterval) {
    clearInterval(syncInterval)
    syncInterval = null
  }
}

const checkSyncStatus = async () => {
  try {
    const status = await dataSourceService.getSyncStatus()
    const wasSyncing = isSyncing.value
    isSyncing.value = status.isAnyRunning
    if (!status.isAnyRunning) {
      stopSyncPolling()
      if (wasSyncing) {
        await loadRecords()
      }
    }
  } catch (error) {
    console.warn(error)
  }
}

const startSyncPolling = () => {
  if (!syncInterval) {
    syncInterval = setInterval(checkSyncStatus, SYNC_POLL_MS)
  }
}

const triggerSync = async () => {
  try {
    await dataSourceService.triggerSync()
    isSyncing.value = true
    showSuccessMessage(t('admin.records_syncStarted'))
    startSyncPolling()
  } catch (error) {
    console.warn(error)
    showErrorMessage(t('admin.records_syncFailed'))
  }
}

const openNewDataSource = (externalIdentifier: string) => {
  router.push({ name: RouteName.AdminRegistryNew, query: { hub: externalIdentifier } })
}

const onHolderAdded = (holder: IDataHolder) => {
  if (!dataHolders.value.some((existing) => existing._id === holder._id)) {
    dataHolders.value = [...dataHolders.value, holder]
  }
}

const onApproved = async (createDataSource: boolean) => {
  const externalIdentifier = recordToApprove.value?.externalIdentifier
  recordToApprove.value = null
  showSuccessMessage(t('admin.records_approved'))
  if (createDataSource && externalIdentifier) {
    openNewDataSource(externalIdentifier)
    return
  }
  await loadRecords()
}

// The title sort depends on the language.
watch(locale, () => {
  if (sortBy.value === DataSourceSortField.TITLE) {
    loadRecords()
  }
})

onMounted(async () => {
  await Promise.all([loadRecords(), loadListsBeside()])
  await checkSyncStatus()
  if (isSyncing.value) {
    startSyncPolling()
  }
})

onUnmounted(() => {
  stopSyncPolling()
  if (searchTimeout) {
    clearTimeout(searchTimeout)
  }
})
</script>

<style lang="scss" scoped>
@use '@/assets/sass/variable' as *;

.admin-records {
  .title {
    font-size: 32px;
    margin: 0 0 4px;
  }

  .lead {
    margin: 0 0 24px;
    color: $gray-900;
  }

  .controls-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
    margin-bottom: 20px;
  }

  .search-input {
    width: 300px;
  }

  .sync-alert {
    margin-bottom: 20px;
  }

  .filter-icon {
    margin-left: 4px;
    vertical-align: middle;
  }

  .muted {
    color: $gray-900;
  }

  .small {
    font-size: 13px;
  }

  .state-tag {
    margin-left: 8px;
  }

  .details {
    display: grid;
    grid-template-columns: 200px 1fr;
    gap: 8px 16px;
    margin: 8px 24px;

    dt {
      font-weight: 600;
    }

    dd {
      margin: 0;
    }
  }

  .pagination-container {
    display: flex;
    justify-content: flex-end;
    margin-top: 16px;
  }
}
</style>
