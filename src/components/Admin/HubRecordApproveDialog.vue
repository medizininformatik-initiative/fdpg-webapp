<template>
  <el-dialog
    :model-value="!!record"
    :title="t('admin.records_approveTitle')"
    width="680px"
    append-to-body
    data-testid="hub-record-approve-dialog"
    @close="emit('close')"
  >
    <template v-if="record">
      <p class="record-title">
        <strong>{{ recordTitle }}</strong>
        <span class="muted"> · {{ record.externalIdentifier }}</span>
      </p>

      <div class="label">
        {{ t('admin.records_contributorsInRecord') }}
        <span class="muted small">{{ t('admin.records_contributorsHelpOnly') }}</span>
      </div>
      <p v-if="!contributors.length" class="muted" data-testid="approve-no-contributors">
        {{ t('admin.records_noContributors') }}
      </p>
      <ul v-else class="contributors" data-testid="approve-contributors">
        <li v-for="contributor in contributors" :key="contributor.name">
          <span>
            {{ contributor.name }}
            <span v-if="contributor.role" class="muted small">({{ contributor.role }})</span>
          </span>
          <el-tag v-if="holderIdFor(contributor.name)" size="small" type="success">
            {{ t('admin.records_inTheList') }}
          </el-tag>
          <el-button
            v-else
            size="small"
            :loading="addingName === contributor.name"
            :data-testid="`add-contributor-${contributor.name}`"
            @click="addContributor(contributor.name)"
          >
            {{ t('admin.records_addToList') }}
          </el-button>
        </li>
      </ul>

      <div class="label">{{ t('admin.records_dataHolders') }}</div>
      <el-select
        v-model="chosenIds"
        multiple
        filterable
        :placeholder="t('admin.records_chooseOneOrMore')"
        :aria-label="t('admin.records_dataHolders')"
        class="holder-select"
        data-testid="approve-holder-select"
      >
        <el-option
          v-for="holder in dataHolders"
          :key="holder._id"
          :label="localizedText(holder.name, locale)"
          :value="holder._id"
        />
      </el-select>
      <p class="muted small">{{ t('admin.records_notInList') }}</p>
    </template>

    <template #footer>
      <el-button @click="emit('close')">{{ t('general.cancel') }}</el-button>
      <el-button
        type="primary"
        :disabled="!chosenIds.length"
        :loading="isSaving"
        data-testid="approve-only"
        @click="approve(false)"
      >
        {{ t('admin.records_approve') }}
      </el-button>
      <el-button
        v-if="canCreateDataSource"
        type="primary"
        :disabled="!chosenIds.length"
        :loading="isSaving"
        data-testid="approve-and-create"
        @click="approve(true)"
      >
        {{ t('admin.records_approveAndCreate') }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import useNotifications from '@/composables/use-notifications'
import { DataHolderService } from '@/services/data-holder/data-holder.service'
import { DataSourceService } from '@/services/data-source/data-source.service'
import { DataHolderSource, type IDataHolder } from '@/types/data-holder.types'
import { DataSourceStatus, getTitleByLanguage, type IDataSource } from '@/types/data-source.types'
import { MII_HUB_RECORD } from '@/utils/data-source-key.util'
import { localizedText } from '@/utils/localized-text.util'
import { computed, ref, watch, type PropType } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps({
  /** The record to approve; the dialog is open while it is set. */
  record: { type: Object as PropType<IDataSource | null>, default: null },
  /** FDPG's shared list of data holders. */
  dataHolders: { type: Array as PropType<IDataHolder[]>, required: true },
})

const emit = defineEmits<{
  close: []
  /** The record is approved; `createDataSource` when Admin chose "Approve and create data source". */
  approved: [createDataSource: boolean]
  /** A contributor was taken over into the list (or found there). */
  holderAdded: [holder: IDataHolder]
}>()

const { t, locale } = useI18n()
const { showErrorMessage } = useNotifications()
const dataHolderService = new DataHolderService()
const dataSourceService = new DataSourceService()

const chosenIds = ref<string[]>([])
const addingName = ref<string | null>(null)
const isSaving = ref(false)

const recordTitle = computed(() => (props.record ? getTitleByLanguage(props.record, locale.value) : ''))
const contributors = computed(() => props.record?.contributorOrganisations ?? [])
const canCreateDataSource = computed(() => props.record?.externalIdentifier !== MII_HUB_RECORD)

/** The list entry with this name in English or German, ignoring case. */
const holderIdFor = (name: string): string | undefined => {
  const wanted = name.trim().toLowerCase()
  return props.dataHolders.find(
    (holder) => holder.name.en?.trim().toLowerCase() === wanted || holder.name.de?.trim().toLowerCase() === wanted,
  )?._id
}

// A new record starts with the data holders already in the list that the Hub names as contributors.
watch(
  () => props.record,
  (record) => {
    chosenIds.value = (record?.contributorOrganisations ?? [])
      .map((contributor) => holderIdFor(contributor.name))
      .filter((id): id is string => !!id)
  },
  { immediate: true },
)

const addContributor = async (name: string) => {
  if (!props.record) {
    return
  }
  addingName.value = name
  try {
    const holder = await dataHolderService.create({
      name: { en: name, de: name },
      source: DataHolderSource.HubContributor,
      hubExternalIdentifier: props.record.externalIdentifier,
    })
    emit('holderAdded', holder)
    if (!chosenIds.value.includes(holder._id)) {
      chosenIds.value = [...chosenIds.value, holder._id]
    }
  } catch (error) {
    console.warn(error)
    showErrorMessage(t('admin.records_addToListFailed'))
  } finally {
    addingName.value = null
  }
}

const approve = async (createDataSource: boolean) => {
  if (!props.record || !chosenIds.value.length) {
    return
  }
  isSaving.value = true
  try {
    await dataSourceService.updateStatus(props.record.externalIdentifier, {
      status: DataSourceStatus.APPROVED,
      dataHolderIds: chosenIds.value,
    })
    emit('approved', createDataSource)
  } catch (error) {
    console.warn(error)
    showErrorMessage(t('admin.records_approveFailed'))
  } finally {
    isSaving.value = false
  }
}
</script>

<style lang="scss" scoped>
@use '@/assets/sass/variable' as *;

.record-title {
  margin-top: 0;
}

.label {
  font-weight: 600;
  margin: 16px 0 8px;
}

.muted {
  color: $gray-900;
}

.small {
  font-size: 13px;
  font-weight: 400;
}

.contributors {
  list-style: none;
  padding: 0;
  margin: 0;

  li {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    padding: 6px 0;
    border-bottom: 1px solid $gray-300;
  }
}

.holder-select {
  width: 100%;
}
</style>
