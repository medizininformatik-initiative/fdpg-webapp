<template>
  <div class="configured-row" :class="{ 'is-selected': isSelected }" :data-testid="`configured-row-${dataSource.key}`">
    <div class="configured-row-main">
      <h5 class="identifier">{{ dataSource.shortName }}</h5>
      <div class="configured-row-text">
        <strong class="configured-row-name">{{ name }}</strong>
        <span v-if="description" class="configured-row-description">{{ description }}</span>
        <span class="configured-row-holder" data-testid="configured-row-holder">{{ holderSummary }}</span>
      </div>
    </div>
    <div class="configured-row-actions">
      <el-button link type="primary" data-testid="configured-row-more-info" @click="isInfoOpen = true">
        {{ t('proposal.moreInfo') }}
      </el-button>
      <el-button
        type="primary"
        data-testid="configured-row-add"
        :disabled="isSelected || !canAdd"
        @click="emit('add', dataSource)"
      >
        <i class="fa-solid fa-plus"></i> {{ t('proposal.addDataSource') }}
      </el-button>
    </div>

    <el-dialog v-model="isInfoOpen" :title="name" width="640px" append-to-body>
      <div class="configured-info" data-testid="configured-row-info">
        <!-- S12: the data source's own description in full; a data source made by hand has no Hub texts. -->
        <p v-if="description" class="configured-info-own-description" data-testid="configured-row-info-description">
          {{ description }}
        </p>
        <template v-if="dataSource.hubRecord">
          <h6>{{ t('proposal.moreInfoHubRecord') }}</h6>
          <p class="configured-info-title">{{ hubText(dataSource.hubRecord.titles) }}</p>
          <p v-if="hubDescription && hubDescription !== description" class="configured-info-description">
            {{ hubDescription }}
          </p>
          <div v-if="dataSource.hubRecord.keywords.length" class="configured-info-keywords">
            <span class="configured-info-label">{{ t('proposal.keywords') }}:</span>
            <el-tag v-for="keyword in dataSource.hubRecord.keywords" :key="keyword" size="small" type="info">
              {{ keyword }}
            </el-tag>
          </div>
        </template>
        <h6>{{ t('proposal.moreInfoDataHolders') }}</h6>
        <ul data-testid="configured-row-info-holders">
          <li v-for="holder in dataSource.dataHolders" :key="holder._id">{{ localizedText(holder.name, locale) }}</li>
        </ul>
        <h6>{{ t('proposal.moreInfoVariableMethod') }}</h6>
        <p data-testid="configured-row-info-method">
          {{ t(`proposal.variableMethodInfo_${dataSource.variableMethod}`) }}
        </p>
        <p>{{ t('proposal.moreInfoLaterPages') }}</p>
      </div>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import type { IHubRecordText, IOfferedDataSource } from '@/types/data-source-config.types'
import { dataHolderSummary } from '@/utils/data-holder-choice.util'
import { localizedText } from '@/utils/localized-text.util'
import { computed, ref, type PropType } from 'vue'
import { useI18n } from 'vue-i18n'

/** One configured data source on page 1 (FDPG-26): a short row, the rest under "More info". */
const props = defineProps({
  dataSource: {
    type: Object as PropType<IOfferedDataSource>,
    required: true,
  },
  isSelected: {
    type: Boolean,
    default: false,
  },
  /** False while the draft is not saved yet, or while the application holds another data source. */
  canAdd: {
    type: Boolean,
    default: true,
  },
})

const emit = defineEmits<{ add: [dataSource: IOfferedDataSource] }>()

const { t, locale } = useI18n()
const isInfoOpen = ref(false)

const name = computed(() => localizedText(props.dataSource.name, locale.value) || props.dataSource.shortName)
const description = computed(() => localizedText(props.dataSource.description, locale.value))

/** One or two data holders by name; three or more as "Several data holders (n)". */
const holderSummary = computed(() => dataHolderSummary(props.dataSource.dataHolders, locale.value, t))

/** The Hub record's text in the page's language, else in the first language it has. */
const hubText = (texts: IHubRecordText[]) => {
  const language = locale.value?.toLowerCase().startsWith('de') ? 'de' : 'en'
  return (texts.find((text) => text.language?.toLowerCase() === language) ?? texts[0])?.value ?? ''
}

/** The Hub record's description; left out where it repeats the data source's own one. */
const hubDescription = computed(() =>
  props.dataSource.hubRecord ? hubText(props.dataSource.hubRecord.descriptions) : '',
)
</script>

<style scoped lang="scss">
@use '@/assets/sass/variable' as *;

.configured-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  padding: 12px 16px;
  border: 1px solid $gray-500;
  border-radius: 5px;
  margin-bottom: 10px;

  &.is-selected {
    border-color: $blue;
  }

  &-main {
    display: flex;
    gap: 12px;
    align-items: flex-start;
    min-width: 0;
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
    gap: 2px;
    min-width: 0;
  }

  &-description {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &-holder {
    font-size: 13px;
    color: $gray-900;
  }

  &-actions {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-shrink: 0;

    i {
      margin-right: 5px;
    }
  }
}

.configured-info {
  h6 {
    margin: 16px 0 6px;
  }

  &-own-description,
  &-description {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  &-keywords {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
  }
}
</style>
