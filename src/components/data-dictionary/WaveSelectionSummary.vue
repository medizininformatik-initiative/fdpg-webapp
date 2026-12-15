<template>
  <!--
    FDPG-32: the variables an application chose from a Method B data dictionary, read-only, for the wizard's review mode
    and the review page. Per chosen wave: the wave, the file version and the variables with the file's texts.
  -->
  <section class="wave-selection-summary" data-testid="wave-selection-summary">
    <h3 class="title">{{ t('proposal.variableSelection_title') }}</h3>
    <p v-if="!selections.length" class="muted" data-testid="wave-selection-summary-empty">
      {{ t('proposal.variableSelection_nothingSelected') }}
    </p>
    <div
      v-for="selection in selections"
      :key="selection.fileId"
      class="wave"
      :data-testid="`wave-selection-summary-${selection.wave ?? 'none'}`"
    >
      <h4 class="wave__title">
        <template v-if="selection.wave">
          {{ t('proposal.variableSelection_wave', { wave: selection.wave }) }} ·
        </template>
        {{ t('proposal.variableSelection_fileVersion', { version: selection.version }) }}
        <span class="muted">· {{ t('proposal.variableSelection_selected', { n: selection.variables.length }) }}</span>
      </h4>
      <ul class="wave__list">
        <li v-for="variable in chosenOf(selection)" :key="variable.name">
          <code>{{ variable.name }}</code>
          <span v-if="variable.text">{{ variable.text }}</span>
        </li>
      </ul>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ResearcherDictionaryService } from '@/services/data-dictionary/researcher-dictionary.service'
import type { IResearcherWaveFileDetail, IWaveSelection } from '@/types/data-dictionary.types'
import { chosenVariablesOf } from '@/utils/wave-variable-list.util'
import { reactive, watch } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{
  dataSourceKey: string
  selections: IWaveSelection[]
}>()

const { t } = useI18n()
const dictionaryService = new ResearcherDictionaryService()
const files = reactive<Record<string, IResearcherWaveFileDetail | null>>({})

const chosenOf = (selection: IWaveSelection) => chosenVariablesOf(selection, files[selection.fileId]?.variables ?? [])

// The texts come from the file the application chose from; without them the names still show.
watch(
  () => props.selections.map((selection) => selection.fileId),
  (fileIds) =>
    fileIds
      .filter((fileId) => !(fileId in files))
      .forEach(async (fileId) => {
        files[fileId] = null
        try {
          files[fileId] = await dictionaryService.getFile(props.dataSourceKey, fileId)
        } catch {
          // Names only.
        }
      }),
  { immediate: true },
)
</script>

<style lang="scss" scoped>
@use '@/assets/sass/variable' as *;

.wave-selection-summary {
  margin-top: 24px;

  .title {
    margin: 0 0 12px;
  }

  .muted {
    color: $gray-900;
  }

  .wave {
    margin-bottom: 16px;

    &__title {
      margin: 0 0 4px;
    }

    &__list {
      list-style: none;
      padding: 0;
      margin: 0;

      li {
        display: flex;
        gap: 12px;
        padding: 2px 0;
      }
    }
  }

  code {
    font-family: monospace;
  }
}
</style>
