<template>
  <!--
    FDPG-32: the Method B part of page 3. The researcher ticks the released waves, then finds variables of each chosen
    wave by search and by the questionnaire filter, ticks them and sees "Selected (n)". Prototype
    #/applications/app-dieticu/edit/VARIABLES (T-12), with two levels and the questionnaire as a filter only, as the
    FDPG-32 brief says. Shows nothing for a data source with another method. In review mode it shows the choice only.
  -->
  <WaveSelectionSummary
    v-if="isMethodB && reviewMode"
    :data-source-key="dataSourceKey"
    :selections="selections ?? []"
  />
  <section
    v-else-if="isMethodB"
    v-loading="isLoading"
    id="wave-variables"
    class="wave-variables"
    data-testid="wave-variables"
    :aria-label="t('proposal.variableSelection_title')"
  >
    <h3 class="title">{{ t('proposal.variableSelection_title') }}</h3>
    <p v-if="loadFailed" class="error" data-testid="wave-variables-load-failed">
      {{ t('proposal.variableSelection_loadFailed') }}
    </p>
    <p v-else-if="!isLoading && !waveOptions.length" class="muted" data-testid="wave-variables-not-released">
      {{ t('proposal.variableSelection_notReleased') }}
    </p>

    <template v-else-if="waveOptions.length">
      <fieldset v-if="hasWaves" class="waves" data-testid="wave-variables-waves">
        <legend class="subtitle">{{ t('proposal.variableSelection_chooseWaves') }}</legend>
        <p class="muted">{{ t('proposal.variableSelection_chooseWavesHint') }}</p>
        <div class="waves__list">
          <el-checkbox
            v-for="option in waveOptions"
            :key="`${option.fileId}-${waveBoxVersion}`"
            :model-value="!!selectionOf(option.fileId)"
            :data-testid="`wave-variables-wave-${option.wave}`"
            @change="(on) => onWaveChange(option, !!on)"
          >
            {{ t('proposal.variableSelection_wave', { wave: option.wave }) }}
            <span class="muted">
              · {{ t('proposal.variableSelection_fileVersion', { version: option.version }) }}
              <template v-if="option.variableCount !== undefined">
                · {{ t('proposal.variableSelection_variableCount', { n: option.variableCount }) }}
              </template>
            </span>
          </el-checkbox>
        </div>
        <p v-if="!chosenOptions.length" class="muted" data-testid="wave-variables-no-wave">
          {{ t('proposal.variableSelection_noWave') }}
        </p>
      </fieldset>

      <template v-if="chosenOptions.length">
        <div class="tools">
          <el-input
            v-model="filter.search"
            clearable
            class="tools__search"
            :placeholder="t('proposal.variableSelection_search')"
            :aria-label="t('proposal.variableSelection_search')"
            data-testid="wave-variables-search"
          />
          <el-select
            v-model="filter.questionnaire"
            class="tools__questionnaire"
            :aria-label="t('proposal.variableSelection_questionnaire')"
            data-testid="wave-variables-questionnaire"
          >
            <el-option value="" :label="t('proposal.variableSelection_allQuestionnaires')" />
            <el-option
              v-for="questionnaire in questionnaireOptions"
              :key="questionnaire"
              :value="questionnaire"
              :label="t('proposal.variableSelection_questionnaireName', { name: questionnaire })"
            />
          </el-select>
        </div>

        <section
          v-for="option in chosenOptions"
          :key="option.fileId"
          :id="waveAnchorId(option.wave)"
          class="wave"
          :data-testid="`wave-variables-list-${option.wave ?? 'none'}`"
        >
          <h4 class="wave__title">
            <template v-if="hasWaves">{{ t('proposal.variableSelection_wave', { wave: option.wave }) }} · </template>
            {{ t('proposal.variableSelection_fileVersion', { version: option.version }) }}
            <span class="muted">
              ·
              {{
                t('proposal.variableSelection_chosenOf', {
                  n: selectionOf(option.fileId)?.variables.length ?? 0,
                  total: files[option.fileId]?.variables.length ?? option.variableCount ?? 0,
                })
              }}
            </span>
          </h4>
          <el-alert
            v-if="warningFor(option)"
            type="warning"
            :closable="false"
            show-icon
            class="wave__warning"
            :title="t('proposal.variableSelection_questionnaireWarning')"
            :data-testid="`wave-variables-warning-${option.wave ?? 'none'}`"
          />
          <p v-if="fileFailed[option.fileId]" class="error">{{ t('proposal.variableSelection_loadFailed') }}</p>
          <p
            v-else-if="files[option.fileId] && !lists[option.fileId]?.length"
            class="muted"
            :data-testid="`wave-variables-no-match-${option.wave ?? 'none'}`"
          >
            {{ t('proposal.variableSelection_noMatch') }}
          </p>
          <div v-for="chapter in lists[option.fileId] ?? []" :key="chapter.level1" class="chapter">
            <h5 class="chapter__title">{{ chapter.level1 }}</h5>
            <div v-for="topic in chapter.topics" :key="topic.level2" class="topic">
              <h6 v-if="topic.level2" class="topic__title">{{ topic.level2 }}</h6>
              <ul class="rows">
                <template v-for="variable in topic.variables" :key="variable.name">
                  <li class="row" :data-testid="`wave-variables-row-${option.wave ?? 'none'}-${variable.name}`">
                    <el-checkbox
                      :model-value="isChosen(option.fileId, variable.name)"
                      @change="(on) => onVariableChange(option, variable.name, !!on)"
                    >
                      {{ variable.text || variable.name }}
                    </el-checkbox>
                    <code class="row__name">{{ variable.name }}</code>
                    <span
                      v-for="questionnaire in variable.questionnaires ?? []"
                      :key="questionnaire"
                      class="row__tag"
                      :title="t('proposal.variableSelection_questionnaireName', { name: questionnaire })"
                    >
                      {{ questionnaire }}
                    </span>
                    <span v-if="variable.instrument" class="row__instrument">{{ variable.instrument }}</span>
                    <el-button
                      link
                      type="primary"
                      class="row__details"
                      :aria-expanded="openDetails === detailId(option, variable.name) ? 'true' : 'false'"
                      @click="toggleDetails(option, variable.name)"
                    >
                      {{ t('proposal.variableSelection_details') }}
                    </el-button>
                  </li>
                  <li
                    v-if="openDetails === detailId(option, variable.name)"
                    class="details"
                    :data-testid="`wave-variables-details-${variable.name}`"
                  >
                    <WaveVariableDetails :variable="variable" />
                  </li>
                </template>
              </ul>
            </div>
          </div>
        </section>

        <section class="selected" data-testid="wave-variables-selected">
          <h4 class="selected__title">{{ t('proposal.variableSelection_selected', { n: totalChosen }) }}</h4>
          <p v-if="!totalChosen" class="muted">{{ t('proposal.variableSelection_nothingSelected') }}</p>
          <template v-for="option in chosenOptions" :key="option.fileId">
            <div v-if="selectionOf(option.fileId)?.variables.length" class="selected__wave">
              <strong v-if="hasWaves">{{ t('proposal.variableSelection_wave', { wave: option.wave }) }}</strong>
              <ul class="selected__list">
                <li
                  v-for="variable in chosenOf(option)"
                  :key="variable.name"
                  :data-testid="`wave-variables-selected-${option.wave ?? 'none'}-${variable.name}`"
                >
                  <span>{{ variable.text || variable.name }}</span>
                  <code class="row__name">{{ variable.name }}</code>
                  <el-button link type="primary" @click="onVariableChange(option, variable.name, false)">
                    {{ t('proposal.variableSelection_remove') }}
                  </el-button>
                </li>
              </ul>
            </div>
          </template>
        </section>
      </template>
    </template>
  </section>
</template>

<script setup lang="ts">
import WaveSelectionSummary from '@/components/data-dictionary/WaveSelectionSummary.vue'
import WaveVariableDetails from '@/components/data-dictionary/WaveVariableDetails.vue'
import { ResearcherDictionaryService } from '@/services/data-dictionary/researcher-dictionary.service'
import { useOfferedDataSourcesStore } from '@/stores/offered-data-sources/offered-data-sources.store'
import type {
  IDictionaryVariable,
  IResearcherDictionary,
  IResearcherWaveFileDetail,
  IWaveSelection,
} from '@/types/data-dictionary.types'
import { VariableMethod } from '@/types/data-source-config.types'
import { needsQuestionnaireWarning } from '@/utils/questionnaire-warning.util'
import {
  chosenVariablesOf,
  filterVariables,
  groupVariables,
  toggleVariable,
  waveOptionsOf,
  type IVariableChapter,
  type IWaveOption,
} from '@/utils/wave-variable-list.util'
import { waveAnchorId } from '@/utils/wave-selection-check.util'
import { ElMessageBox } from 'element-plus'
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{
  /** The configured data source's key. */
  dataSourceKey: string
  reviewMode?: boolean
}>()

/** The application's `waveSelections` of this data source. */
const selections = defineModel<IWaveSelection[] | undefined>('selections')

const { t } = useI18n()
const offeredDataSourcesStore = useOfferedDataSourcesStore()
const dictionaryService = new ResearcherDictionaryService()

const isLoading = ref(false)
const loadFailed = ref(false)
const dictionary = ref<IResearcherDictionary>()
const files = reactive<Record<string, IResearcherWaveFileDetail>>({})
const fileFailed = reactive<Record<string, boolean>>({})
const filter = reactive({ search: '', questionnaire: '' })
/** How long the list waits after the last keystroke before it searches: a wave can hold about 600 variables. */
const SEARCH_DELAY_MS = 200
/** The search the list applies: `filter.search` once the researcher stops typing. */
const appliedSearch = ref('')
let searchTimer: ReturnType<typeof setTimeout> | undefined
watch(
  () => filter.search,
  (search) => {
    clearTimeout(searchTimer)
    searchTimer = setTimeout(() => (appliedSearch.value = search), SEARCH_DELAY_MS)
  },
)
onBeforeUnmount(() => clearTimeout(searchTimer))
const openDetails = ref('')
/** Re-renders the wave boxes after a cancelled removal, so a box shows the wave as still chosen. */
const waveBoxVersion = ref(0)

const isMethodB = computed(
  () => offeredDataSourcesStore.configuredByKey[props.dataSourceKey]?.variableMethod === VariableMethod.B,
)
const waveOptions = computed(() => waveOptionsOf(dictionary.value?.waves ?? [], selections.value))
/** A data source without waves has one file and no wave step (FDPG-32). */
const hasWaves = computed(() => waveOptions.value.some((option) => option.wave !== null))
const selectionOf = (fileId: string) => (selections.value ?? []).find((selection) => selection.fileId === fileId)
const chosenOptions = computed(() =>
  hasWaves.value ? waveOptions.value.filter((option) => selectionOf(option.fileId)) : waveOptions.value,
)
const questionnaireOptions = computed(() =>
  [
    ...new Set(
      chosenOptions.value.flatMap((option) =>
        files[option.fileId]
          ? files[option.fileId].variables.flatMap((variable) => variable.questionnaires ?? [])
          : option.questionnaires,
      ),
    ),
  ].sort(),
)
const totalChosen = computed(() =>
  chosenOptions.value.reduce((sum, option) => sum + (selectionOf(option.fileId)?.variables.length ?? 0), 0),
)

/** The chosen names per file, so each row's tick is a lookup, not a search through the list. */
const chosenNames = computed(
  () => new Map((selections.value ?? []).map((selection) => [selection.fileId, new Set(selection.variables)])),
)
const isChosen = (fileId: string, name: string) => !!chosenNames.value.get(fileId)?.has(name)
const variablesOf = (option: IWaveOption): IDictionaryVariable[] => files[option.fileId]?.variables ?? []
const chosenOf = (option: IWaveOption) => chosenVariablesOf(selectionOf(option.fileId), variablesOf(option))
/** Each chosen wave's list, filtered and grouped once per change of the filter, the files or the chosen waves. */
const lists = computed<Record<string, IVariableChapter[]>>(() =>
  Object.fromEntries(
    chosenOptions.value.map((option) => [
      option.fileId,
      groupVariables(
        filterVariables(variablesOf(option), { search: appliedSearch.value, questionnaire: filter.questionnaire }),
      ),
    ]),
  ),
)
const warningFor = (option: IWaveOption) =>
  needsQuestionnaireWarning(chosenOf(option), dictionary.value?.questionnaireAnsweredByAll)
const detailId = (option: IWaveOption, name: string) => `${option.fileId}|${name}`
const toggleDetails = (option: IWaveOption, name: string) => {
  openDetails.value = openDetails.value === detailId(option, name) ? '' : detailId(option, name)
}

const loadFile = async (fileId: string) => {
  if (files[fileId] || fileFailed[fileId]) {
    return
  }
  try {
    files[fileId] = await dictionaryService.getFile(props.dataSourceKey, fileId)
  } catch {
    fileFailed[fileId] = true
  }
}

const load = async () => {
  isLoading.value = true
  loadFailed.value = false
  try {
    await offeredDataSourcesStore.loadOne(props.dataSourceKey)
    if (!isMethodB.value || props.reviewMode) {
      return
    }
    dictionary.value = await dictionaryService.getDictionary(props.dataSourceKey)
  } catch {
    loadFailed.value = true
  } finally {
    isLoading.value = false
  }
}

watch(
  () => [props.dataSourceKey, props.reviewMode],
  () => load(),
  { immediate: true },
)
watch(
  () => chosenOptions.value.map((option) => option.fileId),
  (fileIds) => fileIds.forEach((fileId) => loadFile(fileId)),
  { immediate: true },
)

const onVariableChange = (option: IWaveOption, name: string, chosen: boolean) => {
  selections.value = toggleVariable(selections.value ?? [], option, name, chosen)
}

/** A wave is ticked at once; removing one that has chosen variables asks first (FDPG-32). */
const onWaveChange = async (option: IWaveOption, on: boolean) => {
  const current = selections.value ?? []
  if (on) {
    if (selectionOf(option.fileId)) {
      return
    }
    selections.value = [
      ...current,
      { fileId: option.fileId, wave: option.wave, version: option.version, variables: [] },
    ]
    return
  }
  const chosen = selectionOf(option.fileId)?.variables.length ?? 0
  if (chosen) {
    try {
      await ElMessageBox.confirm(
        t('proposal.variableSelection_removeWaveConfirm', { wave: option.wave, n: chosen }),
        t('proposal.variableSelection_removeWave'),
        {
          confirmButtonText: t('proposal.variableSelection_removeWave'),
          cancelButtonText: t('general.cancel'),
          type: 'warning',
        },
      )
    } catch {
      waveBoxVersion.value++
      return
    }
  }
  selections.value = (selections.value ?? []).filter((selection) => selection.fileId !== option.fileId)
}
</script>

<style lang="scss" scoped>
@use '@/assets/sass/variable' as *;

.wave-variables {
  margin-top: 24px;

  .title {
    margin: 0 0 12px;
  }

  .subtitle {
    font-weight: 700;
    padding: 0;
  }

  .muted {
    color: $gray-900;
  }

  .error {
    color: $error;
  }

  code {
    font-family: monospace;
  }

  .waves {
    border: 0;
    padding: 0;
    margin: 0 0 24px;

    &__list {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 24px;
    }
  }

  .tools {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin-bottom: 16px;

    &__search {
      flex: 1 1 320px;
    }

    &__questionnaire {
      width: 240px;
    }
  }

  .wave {
    margin-bottom: 32px;

    &__title {
      margin: 0 0 8px;
    }

    &__warning {
      margin-bottom: 12px;
    }
  }

  .chapter__title {
    font-size: 16px;
    margin: 16px 0 4px;
  }

  .topic__title {
    font-size: 14px;
    margin: 8px 0 4px;
    color: $gray-900;
  }

  .rows {
    list-style: none;
    padding: 0;
    margin: 0;
  }

  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 12px;
    border-top: 1px solid $gray-500;
    padding: 4px 0;

    :deep(.el-checkbox) {
      height: auto;
      white-space: normal;
      margin-right: 0;
    }

    &__name {
      font-size: 12px;
      color: $gray-900;
    }

    &__tag {
      font-size: 12px;
      border: 1px solid $gray-600;
      border-radius: 8px;
      padding: 0 8px;
    }

    &__instrument {
      font-size: 12px;
      color: $gray-900;
    }

    &__details {
      margin-left: auto;
    }
  }

  .details {
    padding: 4px 0 12px 24px;
  }

  .selected {
    border-top: 1px solid $gray-600;
    padding-top: 16px;

    &__title {
      margin: 0 0 8px;
    }

    &__wave {
      margin-bottom: 12px;
    }

    &__list {
      list-style: none;
      padding: 0;
      margin: 4px 0 0;

      li {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px 12px;
      }
    }
  }
}
</style>
