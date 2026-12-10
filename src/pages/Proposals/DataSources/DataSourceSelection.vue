<template>
  <div>
    <FdpgLabel htmlFor="sidebar.DataSources" :required="true" size="large"> </FdpgLabel>
    <div class="data-source-container">
      <DataSourceItem
        v-for="(item, i) in builtInDataSources"
        :key="i"
        :dataSource="item"
        :platformIdentifier="i"
        :isSelected="isDataSourceSelected(i)"
        :can-add="!hasConfigured"
        :proposal-id="proposalId"
        @change="handleDataSourceChange(i)"
      />
    </div>
    <div v-if="offeredStore.offered.length" class="configured-data-sources" data-testid="configured-data-sources">
      <FdpgLabel htmlFor="proposal.otherDataSources" size="medium" />
      <ConfiguredDataSourceRow
        v-for="item in offeredStore.offered"
        :key="item.key"
        :data-source="item"
        :is-selected="isConfiguredSelected(item.key)"
        :can-add="!!proposalId && !hasBuiltIn && !hasConfigured"
        @add="addConfigured"
      />
      <p v-if="hasBuiltIn || hasConfigured" class="mix-hint" data-testid="data-source-mix-hint">
        {{ $t('proposal.dataSourceMixHint') }}
      </p>
    </div>
    <TaskViewer v-if="proposalId" :object-id="proposalId" />
  </div>
</template>

<script setup lang="ts">
import FdpgLabel from '@/components/FdpgLabel.vue'
import TaskViewer from '@/components/TaskViewer/TaskViewer.vue'
import DataSourceItem from './DataSourceItem.vue'
import ConfiguredDataSourceRow from './ConfiguredDataSourceRow.vue'
import type { IConfiguredDataSourcePart, IDataSource } from '@/types/proposal.types'
import type { IOfferedDataSource } from '@/types/data-source-config.types'
import { onMounted, computed, type PropType } from 'vue'
import { useConfigStore } from '@/stores/config/config.store'
import { useOfferedDataSourcesStore } from '@/stores/offered-data-sources/offered-data-sources.store'
import type { PlatformIdentifier } from '@/types/platform-identifier.enum'
import { useVModel } from '@vueuse/core'

/**
 * Page 1. MII's card as today, then the configured data sources as short rows (FDPG-26). An application holds either
 * MII or exactly one configured data source; the API refuses a mix as well (PHASE1-RULES decision 1). Built-in and
 * configured data sources come from two stores and are never put into one map by key (decision 2).
 */
const props = defineProps({
  modelValue: {
    type: Array as () => PlatformIdentifier[],
    required: true,
  },
  /** The application's `configuredDataSources`. */
  configured: {
    type: Array as PropType<IConfiguredDataSourcePart[]>,
    default: undefined,
  },
  proposalId: {
    type: String,
    required: false,
  },
})
const emit = defineEmits(['update:modelValue', 'update:configured'])

const selectedSources = useVModel(props, 'modelValue', emit)
const configuredParts = useVModel(props, 'configured', emit)
const configStore = useConfigStore()
const offeredStore = useOfferedDataSourcesStore()

/** The built-in data sources still offered: MII. The retired built-in DIfE is never offered (decision 2). */
const builtInDataSources = computed(
  () =>
    Object.fromEntries(
      Object.entries(configStore.dataSources).filter(([, dataSource]) => dataSource.offered !== false),
    ) as Partial<Record<PlatformIdentifier, IDataSource>>,
)

const hasBuiltIn = computed(() => selectedSources.value.length > 0)
const hasConfigured = computed(() => (configuredParts.value?.length ?? 0) > 0)

const isDataSourceSelected = (dataSource: PlatformIdentifier) => {
  return selectedSources.value.includes(dataSource)
}

const isConfiguredSelected = (key: string) => !!configuredParts.value?.some((part) => part.key === key)

const handleDataSourceChange = (dataSource: PlatformIdentifier) => {
  if (!isDataSourceSelected(dataSource) && !hasConfigured.value) {
    selectedSources.value.push(dataSource)

    emit('update:modelValue', selectedSources.value)
  }
}

/** The API sets the form version the application starts with; the one sent here is the version page 1 showed. */
const addConfigured = (dataSource: IOfferedDataSource) => {
  if (!props.proposalId || hasBuiltIn.value || hasConfigured.value) {
    return
  }
  configuredParts.value = [{ key: dataSource.key, formVersion: dataSource.formVersion, answers: {} }]
}

const loadDataSources = async () => {
  await Promise.all([configStore.getDataSources(), offeredStore.loadOffered()])
}

onMounted(async () => {
  await loadDataSources()
})

// Expose method for testing
defineExpose({
  loadDataSources,
})
</script>

<style scoped lang="scss">
.data-source-container {
  display: flex;
  flex-direction: column;
}

.configured-data-sources {
  margin-bottom: 20px;
}

.mix-hint {
  margin-top: 10px;
}
</style>
