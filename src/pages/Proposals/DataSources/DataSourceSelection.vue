<template>
  <div :class="{ 'data-source-page-with-selection': hasConfigured }">
    <div class="data-source-page-main">
      <FdpgLabel htmlFor="sidebar.DataSources" :required="true" size="large"> </FdpgLabel>
      <div class="data-source-search" role="search" data-testid="data-source-search">
        <el-input
          ref="searchInput"
          v-model="search"
          class="data-source-search-input"
          size="large"
          clearable
          :maxlength="DATA_SOURCE_SEARCH_MAX_LENGTH"
          :placeholder="t('proposal.dataSourceSearch_placeholder')"
          :aria-label="t('proposal.dataSourceSearch_label')"
          data-testid="data-source-search-input"
        >
          <template #prefix><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i></template>
        </el-input>
        <el-select
          v-model="dataHolderId"
          class="data-source-search-holder"
          size="large"
          clearable
          filterable
          :placeholder="t('proposal.dataSourceSearch_allDataHolders')"
          :aria-label="t('proposal.dataSourceSearch_dataHolder')"
          data-testid="data-source-search-holder"
        >
          <el-option
            v-for="option in holderOptions"
            :key="option.id"
            :value="option.id"
            :label="`${option.name} (${option.count})`"
            :data-testid="`data-source-search-holder-${option.id}`"
          />
        </el-select>
        <el-switch
          v-model="titlesOnly"
          :active-text="t('proposal.dataSourceSearch_titlesOnly')"
          :aria-label="t('proposal.dataSourceSearch_titlesOnly')"
          data-testid="data-source-search-titles-only"
        />
      </div>
      <p class="data-source-search-count" role="status" data-testid="data-source-search-count">
        {{ t('proposal.dataSourceSearch_shown', { n: shownCount }) }}
      </p>
      <div class="data-source-container">
        <DataSourceItem
          v-for="entry in shownBuiltIn"
          :key="entry.identifier"
          :dataSource="entry.dataSource"
          :platformIdentifier="entry.identifier"
          :isSelected="isDataSourceSelected(entry.identifier)"
          :can-add="!hasConfigured"
          :proposal-id="proposalId"
          @change="handleDataSourceChange(entry.identifier)"
        />
      </div>
      <div v-if="offeredStore.offered.length" class="configured-data-sources" data-testid="configured-data-sources">
        <FdpgLabel v-if="shownConfigured.length" htmlFor="proposal.otherDataSources" size="medium" />
        <div :aria-busy="offeredStore.searching" data-testid="configured-data-source-results">
          <ConfiguredDataSourceRow
            v-for="item in shownConfigured"
            :key="item.key"
            :data-source="item"
            :can-add="!hasBuiltIn && !hasConfigured"
            @add="addConfigured"
          />
        </div>
        <p v-if="hasBuiltIn || hasConfigured" class="mix-hint" data-testid="data-source-mix-hint">
          {{ t('proposal.dataSourceMixHint') }}
        </p>
      </div>
      <p v-if="showNoMatch" class="data-source-search-empty" data-testid="data-source-search-empty">
        {{ t('proposal.dataSourceSearch_noMatch') }}
        <el-button link type="primary" data-testid="data-source-search-clear" @click="clearFilters">
          {{ t('proposal.dataSourceSearch_clear') }}
        </el-button>
      </p>
      <TaskViewer v-if="proposalId" :object-id="proposalId" />
    </div>
    <!-- FDPG-27: the chosen configured data source shows here only. MII keeps today's card and drawer (MC-11). -->
    <YourSelection v-if="hasConfigured" v-model="configuredParts" :read-only="readOnly" class="data-source-page-side" />
  </div>
</template>

<script setup lang="ts">
import FdpgLabel from '@/components/FdpgLabel.vue'
import TaskViewer from '@/components/TaskViewer/TaskViewer.vue'
import DataSourceItem from './DataSourceItem.vue'
import ConfiguredDataSourceRow from './ConfiguredDataSourceRow.vue'
import YourSelection from './YourSelection.vue'
import type { IConfiguredDataSourcePart, IDataSource } from '@/types/proposal.types'
import type { IOfferedDataSource } from '@/types/data-source-config.types'
import { onMounted, computed, ref, watch, type PropType } from 'vue'
import type { InputInstance } from 'element-plus'
import { useI18n } from 'vue-i18n'
import { useConfigStore } from '@/stores/config/config.store'
import { useOfferedDataSourcesStore } from '@/stores/offered-data-sources/offered-data-sources.store'
import type { PlatformIdentifier } from '@/types/platform-identifier.enum'
import { localizedText } from '@/utils/localized-text.util'
import { DATA_SOURCE_SEARCH_MAX_LENGTH, matchesSearchWords, searchWords } from '@/utils/data-source-search.util'
import { useDebounceFn, useVModel } from '@vueuse/core'

/**
 * Page 1. MII's card as today, then the configured data sources as short rows (FDPG-26). An application holds either
 * MII or exactly one configured data source; the API refuses a mix as well (PHASE1-RULES decision 1). Built-in and
 * configured data sources come from two stores and are never put into one map by key (decision 2).
 *
 * The search, the data-holder filter and "titles only" (FDPG-27, decision S) apply to every entry. The API searches
 * the configured data sources for the words; MII's card is matched here by the same rule. The data-holder filter
 * runs here on the API's answer, whose data holders it lists with their counts (the prototype's agreed note 4). MII
 * has no entry in FDPG's list of data holders, so choosing a data holder hides its card.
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
  /** The application can no longer change: "Your selection" offers no removal. */
  readOnly: {
    type: Boolean,
    default: false,
  },
})
const emit = defineEmits(['update:modelValue', 'update:configured'])

const selectedSources = useVModel(props, 'modelValue', emit)
const configuredParts = useVModel(props, 'configured', emit)
const configStore = useConfigStore()
const offeredStore = useOfferedDataSourcesStore()
const { t, locale } = useI18n()

const SEARCH_DELAY_MS = 300

const searchInput = ref<InputInstance>()
const search = ref('')
const titlesOnly = ref(false)
const dataHolderId = ref<string | undefined>(undefined)

const words = computed(() => searchWords(search.value))
const hasWords = computed(() => words.value.length > 0)
const isFiltering = computed(() => hasWords.value || !!dataHolderId.value)
/** Changes only when the API's answer can change: white space alone, or "titles only" without words, asks nothing. */
const searchKey = computed(() => JSON.stringify([words.value, hasWords.value && titlesOnly.value]))

/** The built-in data sources still offered: MII. The retired built-in DIfE is never offered (decision 2). */
const builtInDataSources = computed(
  () =>
    Object.fromEntries(
      Object.entries(configStore.dataSources).filter(([, dataSource]) => dataSource.offered !== false),
    ) as Partial<Record<PlatformIdentifier, IDataSource>>,
)

/** The texts of a built-in card in both languages: the identifier and title, with full text also the description. */
const builtInTexts = (dataSource: IDataSource, identifier: PlatformIdentifier): string[] => {
  const both = (key: string) => [t(key, {}, { locale: 'de' }), t(key, {}, { locale: 'en' })]
  const titles = [identifier, ...both(dataSource.title)]
  return titlesOnly.value || !dataSource.description ? titles : [...titles, ...both(dataSource.description)]
}

const shownBuiltIn = computed(() =>
  (Object.entries(builtInDataSources.value) as [PlatformIdentifier, IDataSource][])
    .filter(
      ([identifier, dataSource]) =>
        !dataHolderId.value && matchesSearchWords(builtInTexts(dataSource, identifier), words.value),
    )
    .map(([identifier, dataSource]) => ({ identifier, dataSource })),
)

/** The configured data sources that match the words: the API's answer, or the full list without words. */
const searchAnswer = computed(() => (hasWords.value ? offeredStore.results : offeredStore.offered))

const matchedConfigured = computed(() =>
  dataHolderId.value
    ? searchAnswer.value.filter((dataSource) =>
        dataSource.dataHolders.some((holder) => holder._id === dataHolderId.value),
      )
    : searchAnswer.value,
)

/** FDPG-27: a chosen configured data source leaves the list; it shows in "Your selection" only. */
const shownConfigured = computed(() => matchedConfigured.value.filter((item) => !isConfiguredSelected(item.key)))

const shownCount = computed(() => shownBuiltIn.value.length + shownConfigured.value.length)

/** "Nothing matches" only when nothing matches at all; a match that is already chosen sits in "Your selection". */
const showNoMatch = computed(
  () =>
    isFiltering.value &&
    !offeredStore.searching &&
    !offeredStore.searchFailed &&
    shownBuiltIn.value.length + matchedConfigured.value.length === 0,
)

/**
 * The data holders of the configured data sources that match the words, each with the number of those data
 * sources it holds; the chosen data holder does not narrow the counts. A chosen data holder that no longer matches
 * stays in the list with 0, so the list still shows its name.
 */
const holderOptions = computed(() => {
  const options = new Map<string, { id: string; name: string; count: number }>()
  const add = (holder: IOfferedDataSource['dataHolders'][number], count: number) => {
    const option = options.get(holder._id)
    if (option) {
      option.count += count
    } else {
      options.set(holder._id, { id: holder._id, name: localizedText(holder.name, locale.value), count })
    }
  }
  searchAnswer.value.forEach((dataSource) => dataSource.dataHolders.forEach((holder) => add(holder, 1)))
  const chosen = offeredStore.offered
    .flatMap((dataSource) => dataSource.dataHolders)
    .find((holder) => holder._id === dataHolderId.value)
  if (chosen) {
    add(chosen, 0)
  }
  return [...options.values()].sort((a, b) => a.name.localeCompare(b.name, locale.value))
})

const runSearch = useDebounceFn(() => {
  if (hasWords.value) {
    offeredStore.searchOffered({ search: search.value, titlesOnly: titlesOnly.value })
  }
}, SEARCH_DELAY_MS)

watch(searchKey, () => {
  if (!hasWords.value) {
    offeredStore.clearSearch()
    return
  }
  offeredStore.markSearchPending()
  runSearch()
})

/** Clears every filter and puts the keyboard focus back into the search box, since the button disappears. */
const clearFilters = () => {
  search.value = ''
  titlesOnly.value = false
  dataHolderId.value = undefined
  searchInput.value?.focus()
}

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
  // FDPG-7: an application to a configured data source needs no abbreviation, so adding one to an application not
  // saved yet is allowed; the wizard then saves it. MII is added to a saved application, as today.
  if (hasBuiltIn.value || hasConfigured.value) {
    return
  }
  configuredParts.value = [{ key: dataSource.key, formVersion: dataSource.formVersion, answers: {} }]
}

const loadDataSources = async () => {
  await Promise.all([configStore.getDataSources(), offeredStore.loadOffered()])
}

onMounted(async () => {
  offeredStore.clearSearch()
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

.data-source-page-with-selection {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 24px;

  .data-source-page-main {
    flex: 1 1 480px;
    min-width: 0;
  }

  .data-source-page-side {
    flex: 0 1 300px;
    position: sticky;
    top: 16px;
  }
}

.configured-data-sources {
  margin-bottom: 20px;
}

.mix-hint {
  margin-top: 10px;
}

.data-source-search {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 16px;
  margin-bottom: 8px;

  &-input {
    flex: 1 1 320px;
  }

  &-holder {
    flex: 0 1 280px;
  }
}

.data-source-search-count {
  margin: 0 0 12px;
  font-size: 13px;
}

.data-source-search-empty {
  margin-bottom: 20px;
}
</style>
