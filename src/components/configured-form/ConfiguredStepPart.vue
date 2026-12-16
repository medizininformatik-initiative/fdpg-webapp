<template>
  <div class="configured-step-part" :data-testid="`configured-step-part-${step}`" :data-step="step">
    <!--
      WAI-ARIA tabs (PHASE1-RULES decision 9): one tab per configured data source of the application, with its name
      and status. On page 3 the variables part stands inside its data source's tab, before the own questions (S3).
    -->
    <ConfiguredPartTabs
      v-if="page && tabs.length"
      ref="partTabs"
      :tabs="tabs"
      :id-prefix="`configured-${step}`"
      :label="t('proposal.configuredForm_tabs')"
    >
      <template #default="{ tab: shown }">
        <template v-for="tab in [tabOf(shown.key)]" :key="tab.key">
          <VariableSelectionPart
            v-if="isVariablesStep"
            :proposal-id="proposal._id"
            :data-source-key="tab.key"
            :variable-method="tab.variableMethod"
            :settings="tab.form?.variables"
            :text="tab.part.variableText"
            :disabled="reviewMode"
            :show-missing="showMissing"
            @update:text="(value: string) => setVariableText(tab.index, value)"
          >
            <!--
            FDPG-32: Method B's list of waves and variables, inside its data source's part. The slot is given only for
            Method B, so the part's heading stays off for a method without a block of its own.
          -->
            <template v-if="tab.variableMethod === VariableMethod.B" #default>
              <WaveVariableSelection
                :selections="tab.part.waveSelections"
                :data-source-key="tab.key"
                :review-mode="reviewMode"
                @update:selections="(value?: IWaveSelection[]) => setWaveSelections(tab.index, value)"
              />
            </template>
          </VariableSelectionPart>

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
        </template>
      </template>
    </ConfiguredPartTabs>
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
import ConfiguredPartTabs from '@/components/configured-form/ConfiguredPartTabs.vue'
import type { IConfiguredPartTab } from '@/components/configured-form/configured-part-tab.types'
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
import { isFreeTextRequired } from '@/utils/variable-free-text'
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

interface IPartTab extends IConfiguredPartTab {
  index: number
  part: IConfiguredDataSourcePart
  variableMethod?: VariableMethod
  form?: IFormDefinition
  failed: boolean
}

const isVariablesStep = computed(() => props.step === CreatPrposalSteps.Variables)

/**
 * Page 3's required items of a part beside its own questions: the free text (S3). The marked file and the
 * waves are not required at the hand-in, so they never count as missing.
 */
const missingOfVariables = (part: IConfiguredDataSourcePart, form: IFormDefinition, method?: VariableMethod) =>
  isVariablesStep.value && isFreeTextRequired(method, form.variables) && !part.variableText?.trim() ? 1 : 0

/**
 * Page 3 gives every data source a tab: it always asks the variables part. On the other pages a data source
 * without own questions gets no tab; while its form loads it keeps one.
 */
const tabs = computed<IPartTab[]>(() =>
  parts.value
    .map((part, index) => {
      const form = forms[versionId(part)]
      const variableMethod = offeredStore.configuredByKey[part.key]?.variableMethod
      const missing = form
        ? missingAnswersOfPage(form.elements, page.value!, part.answers).length +
          missingOfVariables(part, form, variableMethod)
        : 0
      return {
        key: part.key,
        name: offeredStore.configuredByKey[part.key]?.shortName ?? part.key,
        index,
        part,
        variableMethod,
        form,
        failed: !!failed[versionId(part)],
        missing,
        complete: !!form && missing === 0,
      }
    })
    .filter((tab) => isVariablesStep.value || !tab.form || questionsOfPage(tab.form.elements, page.value!).length > 0),
)

/** The tab's own data: the slot of the shared tabs hands back the tab by its key. */
const tabOf = (key: string) => tabs.value.find((tab) => tab.key === key)!

const partTabs = ref<InstanceType<typeof ConfiguredPartTabs>>()

// "Next Step" opens the first tab with missing fields (PHASE1-RULES decision 9).
watch(
  () => props.showMissing,
  (showMissing) => {
    if (showMissing && !partTabs.value?.activeTab?.missing) {
      partTabs.value?.resetChoice()
    }
  },
)

const setAnswers = (index: number, answers: ConfiguredAnswers) => {
  const updated = [...parts.value]
  updated[index] = { ...updated[index], answers }
  proposal.value.configuredDataSources = updated
}

// A data source that was paused after it was chosen stays in the application but is no longer offered, so its
// record is read one by one rather than taken from the offered list alone.
onMounted(() => (proposal.value.configuredDataSources ?? []).forEach((part) => offeredStore.loadOne(part.key)))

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
</style>
