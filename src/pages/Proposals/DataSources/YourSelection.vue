<template>
  <aside class="your-selection" :aria-label="t('proposal.yourSelection_title')" data-testid="your-selection">
    <div class="your-selection-head">
      <strong>{{ t('proposal.yourSelection_title') }}</strong>
      <span data-testid="your-selection-count">{{ t('proposal.yourSelection_count', { n: keys.length }) }}</span>
    </div>
    <ul v-if="keys.length" class="your-selection-list">
      <li v-for="key in keys" :key="key" class="your-selection-item" :data-testid="`your-selection-${key}`">
        <h5 class="identifier">{{ dataSourceOf(key)?.shortName ?? key }}</h5>
        <div class="your-selection-text">
          <span class="your-selection-name">{{ nameOf(key) }}</span>
          <small v-if="holdersOf(key)" data-testid="your-selection-holders">{{ holdersOf(key) }}</small>
        </div>
        <el-button
          v-if="!readOnly"
          link
          type="primary"
          :aria-label="t('proposal.yourSelection_remove', { name: nameOf(key) })"
          :title="t('proposal.yourSelection_remove', { name: nameOf(key) })"
          data-testid="your-selection-remove"
          @click="askRemove(key)"
        >
          <i class="fa-solid fa-trash" aria-hidden="true"></i>
        </el-button>
      </li>
    </ul>
    <p v-else class="your-selection-empty">{{ t('proposal.noDataSourcesSelected') }}</p>
    <p class="your-selection-foot">{{ t('proposal.yourSelection_foot') }}</p>
  </aside>
</template>

<script setup lang="ts">
import type { IConfiguredDataSourcePart } from '@/types/proposal.types'
import { useOfferedDataSourcesStore } from '@/stores/offered-data-sources/offered-data-sources.store'
import { dataHolderSummary } from '@/utils/data-holder-choice.util'
import { localizedText } from '@/utils/localized-text.util'
import { ElMessageBox } from 'element-plus'
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * "Your selection" on page 1 (FDPG-27, prototype page 1 note 5, MC-11): the configured data source the application
 * holds, shown here and nowhere else; it leaves the list of data sources once chosen. Removing it asks first, since
 * its answers leave the draft with it. MII keeps today's card and drawer (MC-11: MII-only applications keep the
 * drawer), so this panel lists configured data sources only and shows only while the application holds one.
 */
const props = withDefaults(defineProps<{ readOnly?: boolean }>(), { readOnly: false })
const parts = defineModel<IConfiguredDataSourcePart[] | undefined>({ required: true })

const { t, locale } = useI18n()
const offeredStore = useOfferedDataSourcesStore()

const keys = computed(() => (parts.value ?? []).map((part) => part.key))

// The data source's names, also once it is paused and no longer on page 1.
watch(keys, (list) => list.forEach((key) => offeredStore.loadOne(key)), { immediate: true })

const dataSourceOf = (key: string) => offeredStore.configuredByKey[key]
const nameOf = (key: string) =>
  localizedText(dataSourceOf(key)?.name, locale.value) || dataSourceOf(key)?.shortName || key
const holdersOf = (key: string) => dataHolderSummary(dataSourceOf(key)?.dataHolders ?? [], locale.value, t)

const askRemove = async (key: string) => {
  if (props.readOnly) {
    return
  }
  try {
    await ElMessageBox.confirm(
      t('proposal.yourSelection_removeConfirm'),
      t('proposal.yourSelection_removeTitle', { name: nameOf(key) }),
      {
        confirmButtonText: t('proposal.yourSelection_removeButton'),
        cancelButtonText: t('general.cancel'),
        type: 'warning',
      },
    )
  } catch {
    return
  }
  parts.value = (parts.value ?? []).filter((part) => part.key !== key)
}
</script>

<style scoped lang="scss">
@use '@/assets/sass/variable' as *;

.your-selection {
  border: 1px solid $gray-500;
  border-radius: 5px;
  padding: 12px 16px;

  &-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 8px;
    margin-bottom: 8px;

    span {
      font-size: 13px;
    }
  }

  &-list {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  &-item {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 8px 0;
    border-top: 1px solid $gray-500;

    .el-button {
      margin-left: auto;
    }
  }

  .identifier {
    margin: 0;
    color: $white;
    font-size: 12px;
    padding: 0 12px;
    font-weight: 400;
    line-height: 20px;
    border-radius: 5px;
    background-color: $blue;
    white-space: nowrap;
  }

  &-text {
    display: flex;
    flex-direction: column;
    min-width: 0;
    overflow-wrap: anywhere;

    small {
      color: $gray-900;
    }
  }

  &-empty {
    color: $blue;
    margin: 8px 0;
  }

  &-foot {
    font-size: 13px;
    margin: 8px 0 0;
  }
}
</style>
