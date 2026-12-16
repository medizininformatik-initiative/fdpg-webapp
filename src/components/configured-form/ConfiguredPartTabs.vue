<template>
  <div class="configured-part-tabs" :data-testid="testId">
    <!-- WAI-ARIA tabs (PHASE1-RULES decision 9): one tab per configured data source, with its name and status. -->
    <div class="configured-part-tabs__list" role="tablist" :aria-label="label" @keydown="onTabKeydown">
      <button
        v-for="tab in tabs"
        :id="tabId(tab.key)"
        :key="tab.key"
        ref="tabButtons"
        type="button"
        role="tab"
        class="configured-part-tabs__tab"
        :class="{ 'is-active': tab.key === activeTab?.key }"
        :aria-selected="tab.key === activeTab?.key"
        :aria-controls="panelId(tab.key)"
        :tabindex="tab.key === activeTab?.key ? 0 : -1"
        :data-testid="`configured-tab-${tab.key}`"
        @click="pick(tab.key)"
      >
        <span class="configured-part-tabs__name">{{ tab.name }}</span>
        <el-tag
          v-if="(tab.missing ?? 0) > 0"
          size="small"
          type="warning"
          :data-testid="`configured-tab-missing-${tab.key}`"
        >
          {{ t('proposal.configuredForm_fieldsMissing', { count: tab.missing }) }}
        </el-tag>
        <el-tag
          v-else-if="tab.complete"
          size="small"
          type="success"
          :data-testid="`configured-tab-complete-${tab.key}`"
        >
          {{ t('proposal.configuredForm_complete') }}
        </el-tag>
      </button>
    </div>

    <div
      v-for="tab in tabs"
      v-show="tab.key === activeTab?.key"
      :id="panelId(tab.key)"
      :key="tab.key"
      role="tabpanel"
      class="configured-part-tabs__panel"
      tabindex="0"
      :aria-labelledby="tabId(tab.key)"
      :data-testid="`configured-panel-${tab.key}`"
    >
      <slot :tab="tab" />
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * The tabs of the configured data sources' parts (PHASE1-RULES decision 9): one component for the wizard
 * (`ConfiguredStepPart.vue`), the preview (`ConfiguredFormPreview.vue`) and the application pages (review page and
 * details, through `ConfiguredPartSummary.vue`). Each tab carries the data source's name, which appears nowhere
 * else in the part, and its status when the caller gives one: the number of missing answers, or "Complete".
 * The chosen tab's content is the default slot; it receives the tab, and the caller finds its own data by `key`. Without a choice the first tab with missing answers opens, else
 * the first tab.
 *
 * `show` is emitted with a data source's key when its part comes into view (a click, the arrow keys, `showPart`);
 * `showPart(key)` brings a data source's tab into view and scrolls to the tabs.
 */
import type { IConfiguredPartTab } from '@/components/configured-form/configured-part-tab.types'
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const props = withDefaults(
  defineProps<{
    tabs: IConfiguredPartTab[]
    /** Keeps the ids unique when a page shows more than one set of tabs. */
    idPrefix: string
    /** The tab list's accessible name. */
    label: string
    testId?: string
  }>(),
  { testId: 'configured-part-tabs' },
)

const emit = defineEmits<{ show: [key: string] }>()

defineSlots<{ default(props: { tab: IConfiguredPartTab }): unknown }>()

const { t } = useI18n()

/** The tab the reader chose; cleared by `resetChoice` so the first tab with missing answers opens again. */
const activeKey = ref<string>()
const activeTab = computed(
  () =>
    props.tabs.find((tab) => tab.key === activeKey.value) ??
    props.tabs.find((tab) => (tab.missing ?? 0) > 0) ??
    props.tabs[0],
)

const tabId = (key: string) => `${props.idPrefix}-tab-${key}`
const panelId = (key: string) => `${props.idPrefix}-panel-${key}`

const pick = (key: string) => {
  activeKey.value = key
  emit('show', key)
}

const tabButtons = ref<HTMLButtonElement[]>([])
const onTabKeydown = (event: KeyboardEvent) => {
  const current = props.tabs.findIndex((tab) => tab.key === activeTab.value?.key)
  const last = props.tabs.length - 1
  const next: Record<string, number> = {
    ArrowRight: current >= last ? 0 : current + 1,
    ArrowLeft: current <= 0 ? last : current - 1,
    Home: 0,
    End: last,
  }
  if (!(event.key in next)) {
    return
  }
  event.preventDefault()
  const target = props.tabs[next[event.key]]
  pick(target.key)
  tabButtons.value.find((button) => button.id === tabId(target.key))?.focus()
}

/** Brings a data source's tab into view: page 9's links and "Next Step" when it stays on the page. */
const showPart = async (key: string) => {
  if (!props.tabs.some((tab) => tab.key === key)) {
    return
  }
  pick(key)
  await nextTick()
  document.getElementById(tabId(key))?.scrollIntoView?.({ block: 'start' })
}

/** Forgets the reader's choice, so the first tab with missing answers opens ("Next Step", decision 9). */
const resetChoice = () => {
  activeKey.value = undefined
}

defineExpose({ showPart, resetChoice, activeTab })
</script>

<style scoped lang="scss">
.configured-part-tabs__list {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  border-bottom: 1px solid var(--el-border-color);
}

.configured-part-tabs__tab {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  border: 1px solid transparent;
  border-bottom: none;
  border-radius: 4px 4px 0 0;
  background: none;
  font: inherit;
  cursor: pointer;

  &.is-active {
    border-color: var(--el-border-color);
    background: var(--el-bg-color);
    margin-bottom: -1px;
    font-weight: 600;
  }

  &:focus-visible {
    outline: 2px solid var(--el-color-primary);
    outline-offset: 2px;
  }
}

.configured-part-tabs__panel {
  padding: 16px 0;

  &:focus-visible {
    outline: 2px solid var(--el-color-primary);
  }
}
</style>
