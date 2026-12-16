<template>
  <template v-for="choice in choices" :key="choice.key">
    <FdpgLabel html-for="proposal.addressees" size="medium" />
    <el-card class="form-group configured-data-holders" :data-testid="`configured-data-holders-${choice.key}`">
      <FdpgLabel info="proposal.dataHolderChoice_info" html-for="proposal.dataHolderChoice_title" />
      <div class="configured-data-holders-list" role="group" :aria-label="t('proposal.dataHolderChoice_title')">
        <el-checkbox
          :model-value="choice.all"
          :disabled="readOnly || choice.all"
          data-testid="configured-data-holders-all"
          @change="(value: CheckboxValueType) => value && setAll(choice.key)"
        >
          {{ t('proposal.dataSourceSearch_allDataHolders') }}
        </el-checkbox>
        <el-checkbox
          v-for="holder in choice.holders"
          :key="holder._id"
          :model-value="choice.all || choice.chosen.includes(holder._id)"
          :disabled="readOnly || isLastChosen(choice, holder._id)"
          :data-testid="`configured-data-holders-${holder._id}`"
          @change="(value: CheckboxValueType) => setOne(choice.key, holder._id, !!value)"
        >
          {{ localizedText(holder.name, locale) }}
        </el-checkbox>
      </div>
    </el-card>
  </template>
</template>

<script setup lang="ts">
import FdpgLabel from '@/components/FdpgLabel.vue'
import { useOfferedDataSourcesStore } from '@/stores/offered-data-sources/offered-data-sources.store'
import type { IConfiguredDataSourcePart } from '@/types/proposal.types'
import { offersDataHolderChoice, type INamedDataHolder } from '@/utils/data-holder-choice.util'
import { localizedText } from '@/utils/localized-text.util'
import type { CheckboxValueType } from 'element-plus'
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * Page 3: the data holders the researcher asks, per configured data source with more than one data holder (FDPG-26).
 * "All data holders" is the default and is stored as no choice at all (`dataHolderIds` absent), so an application
 * asks every data holder until the researcher unticks one. At least one data holder stays ticked. MII keeps its own
 * "Desired locations" (`ProjectAddresses.vue`); this part never shows for MII.
 */
withDefaults(defineProps<{ readOnly?: boolean }>(), { readOnly: false })
const parts = defineModel<IConfiguredDataSourcePart[] | undefined>({ required: true })

const { t, locale } = useI18n()
const offeredStore = useOfferedDataSourcesStore()

const keys = computed(() => (parts.value ?? []).map((part) => part.key))
watch(keys, (list) => list.forEach((key) => offeredStore.loadOne(key)), { immediate: true })

interface IHolderChoice {
  key: string
  holders: INamedDataHolder[]
  all: boolean
  chosen: string[]
}

const choices = computed<IHolderChoice[]>(() =>
  (parts.value ?? [])
    .map((part) => ({
      key: part.key,
      holders: offeredStore.configuredByKey[part.key]?.dataHolders ?? [],
      all: !part.dataHolderIds?.length,
      chosen: part.dataHolderIds ?? [],
    }))
    .filter((choice) => offersDataHolderChoice(choice.holders)),
)

const isLastChosen = (choice: IHolderChoice, id: string) =>
  !choice.all && choice.chosen.length === 1 && choice.chosen[0] === id

const setIds = (key: string, ids: string[] | undefined) => {
  parts.value = (parts.value ?? []).map((part) => {
    if (part.key !== key) {
      return part
    }
    const changed: IConfiguredDataSourcePart = { ...part, dataHolderIds: ids }
    if (!ids) {
      delete changed.dataHolderIds
    }
    return changed
  })
}

const setAll = (key: string) => setIds(key, undefined)

/** Unticking one data holder narrows the choice; ticking every data holder again means "All data holders". */
const setOne = (key: string, id: string, isChosen: boolean) => {
  const choice = choices.value.find((candidate) => candidate.key === key)
  if (!choice) {
    return
  }
  const allIds = choice.holders.map((holder) => holder._id)
  const current = choice.all ? allIds : choice.chosen
  const next = isChosen ? [...new Set([...current, id])] : current.filter((candidate) => candidate !== id)
  if (!next.length) {
    return
  }
  setIds(key, allIds.every((holderId) => next.includes(holderId)) ? undefined : next)
}
</script>

<style scoped lang="scss">
.configured-data-holders-list {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 20px;
  margin-top: 8px;
}
</style>
