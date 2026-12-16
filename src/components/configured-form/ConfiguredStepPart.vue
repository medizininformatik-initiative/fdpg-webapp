<template>
  <div class="configured-step-part" :data-testid="`configured-step-part-${step}`" :data-step="step">
    <!-- Page 3 asks for the variables before the data source's own questions. -->
    <VariableSelectionPart
      v-for="variablePart in variableParts"
      :key="variablePart.part.key"
      :proposal-id="proposal._id"
      :data-source-key="variablePart.part.key"
      :variable-method="variablePart.variableMethod"
      :settings="variablePart.settings"
      :text="variablePart.part.variableText"
      :disabled="reviewMode"
      :show-missing="showMissing"
      @update:text="(value: string) => setVariableText(variablePart.index, value)"
    >
      <!--
        FDPG-32: Method B's list of waves and variables, inside its data source's part. The slot is given only for
        Method B, so the part's heading stays off for a method without a block of its own.
      -->
      <template v-if="variablePart.variableMethod === VariableMethod.B" #default>
        <WaveVariableSelection
          :selections="variablePart.part.waveSelections"
          :data-source-key="variablePart.part.key"
          :review-mode="reviewMode"
          @update:selections="(value?: IWaveSelection[]) => setWaveSelections(variablePart.index, value)"
        />
      </template>
    </VariableSelectionPart>

    <template v-if="page && tabs.length">
      <!-- WAI-ARIA tabs (PHASE1-RULES decision 9): one tab per configured data source of the application. -->
      <div
        class="configured-step-part__tabs"
        role="tablist"
        :aria-label="t('proposal.configuredForm_tabs')"
        @keydown="onTabKeydown"
      >
        <button
          v-for="tab in tabs"
          :id="tabId(tab.key)"
          :key="tab.key"
          ref="tabButtons"
          type="button"
          role="tab"
          class="configured-step-part__tab"
          :class="{ 'is-active': tab.key === activeTab?.key }"
          :aria-selected="tab.key === activeTab?.key"
          :aria-controls="panelId(tab.key)"
          :tabindex="tab.key === activeTab?.key ? 0 : -1"
          :data-testid="`configured-tab-${tab.key}`"
          @click="activeKey = tab.key"
        >
          <span class="configured-step-part__tab-name">{{ tab.shortName }}</span>
          <el-tag
            v-if="tab.missing > 0"
            size="small"
            type="warning"
            :data-testid="`configured-tab-missing-${tab.key}`"
          >
            {{ t('proposal.configuredForm_fieldsMissing', { count: tab.missing }) }}
          </el-tag>
          <el-tag v-else-if="tab.form" size="small" type="success" :data-testid="`configured-tab-complete-${tab.key}`">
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
        class="configured-step-part__panel"
        tabindex="0"
        :aria-labelledby="tabId(tab.key)"
      >
        <el-alert
          v-if="tab.failed"
          type="error"
          :closable="false"
          :title="t('proposal.configuredForm_loadError')"
          :data-testid="`configured-tab-error-${tab.key}`"
        />
        <ConfiguredQuestionList
          v-else-if="tab.form"
          :elements="tab.form.elements"
          :page="page"
          :model-value="tab.part.answers ?? {}"
          :read-only="reviewMode"
          :show-missing="showMissing"
          @update:model-value="(answers: ConfiguredAnswers) => setAnswers(tab.index, answers)"
        />
        <el-skeleton v-else :rows="3" animated />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
/**
 * The configured data source's part of one wizard page (Phase 1, FDPG-7). NewPage.vue renders this component
 * for every step of an application that holds a configured data source, so MII and DIfE applications never
 * see it; it stays empty on the steps without own questions (pages 1, 2 and 9).
 * The basic fields stay where they are today, above this part. The part shows the questions of the released
 * form version the application holds, one tab per data source, and writes the answers into
 * `configuredDataSources[i].answers`. Keep a single root element: NewPage.vue uses v-show on it.
 */
import ConfiguredQuestionList from '@/components/configured-form/ConfiguredQuestionList.vue'
import { loadReleasedForm } from '@/components/configured-form/released-forms'
import VariableSelectionPart from '@/components/configured-variables/VariableSelectionPart.vue'
import WaveVariableSelection from '@/components/data-dictionary/WaveVariableSelection.vue'
import { useOfferedDataSourcesStore } from '@/stores/offered-data-sources/offered-data-sources.store'
import { CreatPrposalSteps } from '@/types/create-proposal-steps.enum'
import type { IWaveSelection } from '@/types/data-dictionary.types'
import { VariableMethod } from '@/types/data-source-config.types'
import type { IFormDefinition } from '@/types/form-definition.types'
import type { IConfiguredDataSourcePart, IProposal } from '@/types/proposal.types'
import {
  type ConfiguredAnswers,
  missingAnswersOfPage,
  questionsOfPage,
  WIZARD_PAGE_OF_STEP,
} from '@/utils/configured-form'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{
  step: CreatPrposalSteps
  reviewMode?: boolean
  /** Marks the required questions without an answer in red: after "Next Step" or page 9's check (FDPG-7). */
  showMissing?: boolean
}>()

/** The application the part belongs to; the part writes its answers into `configuredDataSources`. */
const proposal = defineModel<IProposal>({ required: true })

const { t } = useI18n()
const offeredStore = useOfferedDataSourcesStore()

const page = computed(() => WIZARD_PAGE_OF_STEP[props.step])
const parts = computed<IConfiguredDataSourcePart[]>(() => proposal.value?.configuredDataSources ?? [])

const versionId = (part: IConfiguredDataSourcePart) => `${part.key}@${part.formVersion}`
const forms = reactive<Record<string, IFormDefinition>>({})
const failed = reactive<Record<string, boolean>>({})

watch(
  () => (page.value ? parts.value.map(versionId).join('|') : ''),
  () => {
    if (!page.value) {
      return
    }
    parts.value.forEach((part) => {
      const id = versionId(part)
      if (forms[id] || part.formVersion === undefined) {
        return
      }
      offeredStore.loadOne(part.key)
      loadReleasedForm(part.key, part.formVersion)
        .then((form) => {
          forms[id] = form
          delete failed[id]
        })
        .catch((error) => {
          console.warn(error)
          failed[id] = true
        })
    })
  },
  { immediate: true },
)

interface IPartTab {
  key: string
  index: number
  part: IConfiguredDataSourcePart
  shortName: string
  form?: IFormDefinition
  failed: boolean
  missing: number
}

/** A data source without own questions on this page gets no tab; while its form loads it keeps one. */
const tabs = computed<IPartTab[]>(() =>
  parts.value
    .map((part, index) => {
      const form = forms[versionId(part)]
      return {
        key: part.key,
        index,
        part,
        shortName: offeredStore.configuredByKey[part.key]?.shortName ?? part.key,
        form,
        failed: !!failed[versionId(part)],
        missing: form ? missingAnswersOfPage(form.elements, page.value!, part.answers).length : 0,
      }
    })
    .filter((tab) => !tab.form || questionsOfPage(tab.form.elements, page.value!).length > 0),
)

/** The first tab with missing fields opens first (FDPG-7); a click or the arrow keys change it. */
const activeKey = ref<string>()
const activeTab = computed(
  () =>
    tabs.value.find((tab) => tab.key === activeKey.value) ??
    tabs.value.find((tab) => tab.missing > 0) ??
    tabs.value[0],
)

// "Next Step" opens the first tab with missing fields (PHASE1-RULES decision 9).
watch(
  () => props.showMissing,
  (showMissing) => {
    if (showMissing && !activeTab.value?.missing) {
      activeKey.value = undefined
    }
  },
)

const tabId = (key: string) => `configured-tab-${props.step}-${key}`
const panelId = (key: string) => `configured-panel-${props.step}-${key}`

const tabButtons = ref<HTMLButtonElement[]>([])
const onTabKeydown = (event: KeyboardEvent) => {
  const current = tabs.value.findIndex((tab) => tab.key === activeTab.value?.key)
  const last = tabs.value.length - 1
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
  const target = tabs.value[next[event.key]]
  activeKey.value = target.key
  tabButtons.value.find((button) => button.id === tabId(target.key))?.focus()
}

const setAnswers = (index: number, answers: ConfiguredAnswers) => {
  const updated = [...parts.value]
  updated[index] = { ...updated[index], answers }
  proposal.value.configuredDataSources = updated
}

// A data source that was paused after it was chosen stays in the application but is no longer offered, so its
// record is read one by one rather than taken from the offered list alone.
onMounted(() =>
  (proposal.value.configuredDataSources ?? []).forEach((part) => offeredStore.loadOne(part.key)),
)

/**
 * The variables part of page 3, one per configured data source of the application and nowhere else. It
 * carries the method's own block and the free-text field, so every method has one.
 */
const variableParts = computed(() =>
  props.step !== CreatPrposalSteps.Variables
    ? []
    : parts.value.map((part, index) => ({
        part,
        index,
        variableMethod: offeredStore.configuredByKey[part.key]?.variableMethod,
        settings: forms[versionId(part)]?.variables,
      })),
)

const setVariableText = (index: number, variableText: string) => {
  const updated = [...parts.value]
  updated[index] = { ...updated[index], variableText }
  proposal.value.configuredDataSources = updated
}

/** The waves and variables chosen in Method B's list (FDPG-32); the wizard's autosave stores them. */
const setWaveSelections = (index: number, waveSelections: IWaveSelection[] | undefined) => {
  const updated = [...parts.value]
  updated[index] = { ...updated[index], waveSelections }
  proposal.value.configuredDataSources = updated
}
</script>

<style scoped lang="scss">
.configured-step-part {
  margin-top: 24px;
}

.configured-step-part__tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  border-bottom: 1px solid var(--el-border-color);
}

.configured-step-part__tab {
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

.configured-step-part__panel {
  padding: 16px 0;

  &:focus-visible {
    outline: 2px solid var(--el-color-primary);
  }
}
</style>
