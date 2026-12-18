<template>
  <!-- F1: create a data source from an approved Hub record or by hand (prototype #/admin/registry/new). -->
  <div class="admin-registry-new fdpg-input-frame" data-testid="admin-registry-new" v-loading="isLoading">
    <h2 class="title">{{ t('admin.newDataSource') }}</h2>

    <el-form label-position="top" class="form" @submit.prevent="save">
      <el-form-item :label="t('admin.registryNew_way')">
        <el-radio-group v-model="way" data-testid="new-way" @change="onWayChange">
          <el-radio :value="Way.Hub" data-testid="new-way-hub">{{ t('admin.registryNew_fromHub') }}</el-radio>
          <el-radio :value="Way.Scratch" data-testid="new-way-scratch">{{
            t('admin.registryNew_fromScratch')
          }}</el-radio>
        </el-radio-group>
      </el-form-item>

      <el-form-item v-if="way === Way.Hub" :label="t('admin.registryNew_hubRecord')">
        <el-select
          v-model="hubExternalIdentifier"
          filterable
          :placeholder="t('admin.registryNew_chooseRecord')"
          :no-data-text="t('admin.registryNew_noRecordLeft')"
          class="wide"
          data-testid="new-hub-record"
          @change="fillFromRecord"
        >
          <el-option
            v-for="record in availableRecords"
            :key="record.externalIdentifier"
            :label="`${getTitleByLanguage(record, locale)} · ${record.externalIdentifier}`"
            :value="record.externalIdentifier"
          />
        </el-select>
      </el-form-item>

      <el-form-item :label="t('admin.registry_key')" :error="keyError">
        <el-input
          v-model="form.key"
          maxlength="12"
          class="narrow"
          data-testid="new-key"
          @input="form.key = normalizeDataSourceKey(form.key)"
        />
        <div class="hint">{{ t('admin.registryNew_keyHint') }}</div>
      </el-form-item>

      <el-form-item :label="t('admin.registry_shortName')">
        <el-input v-model="form.shortName" maxlength="20" show-word-limit class="narrow" data-testid="new-short-name" />
      </el-form-item>

      <div class="two-columns">
        <el-form-item :label="t('admin.registryNew_nameEn')">
          <el-input v-model="form.nameEn" data-testid="new-name-en" />
        </el-form-item>
        <el-form-item :label="t('admin.registryNew_nameDe')">
          <el-input v-model="form.nameDe" data-testid="new-name-de" />
        </el-form-item>
        <el-form-item :label="t('admin.registryNew_descriptionEn')">
          <el-input v-model="form.descriptionEn" type="textarea" :rows="4" />
        </el-form-item>
        <el-form-item :label="t('admin.registryNew_descriptionDe')">
          <el-input v-model="form.descriptionDe" type="textarea" :rows="4" />
        </el-form-item>
      </div>

      <el-form-item :label="t('admin.registry_method')">
        <el-radio-group v-model="form.variableMethod" data-testid="new-method">
          <el-radio v-for="method in methods" :key="method" :value="method">
            {{ t(`admin.registry_methodLong_${method}`) }}
          </el-radio>
        </el-radio-group>
      </el-form-item>

      <el-form-item :label="t('admin.registryNew_firstDataHolder')">
        <el-select
          v-model="form.firstDataHolderId"
          filterable
          :placeholder="t('admin.registryNew_chooseDataHolder')"
          class="wide"
          data-testid="new-first-holder"
        >
          <el-option
            v-for="holder in dataHolders"
            :key="holder._id"
            :label="localizedText(holder.name, locale)"
            :value="holder._id"
          />
        </el-select>
        <div class="hint">{{ t('admin.registryNew_firstDataHolderHint') }}</div>
        <!-- S1: every other data holder chosen at approval is kept as a further data holder. -->
        <div v-if="furtherApprovedHolders.length" class="hint" data-testid="new-further-holders">
          {{ t('admin.registryNew_furtherHolders', { names: furtherApprovedHolders.join('; ') }) }}
        </div>
      </el-form-item>

      <div class="actions">
        <el-button @click="router.push({ name: RouteName.AdminRegistry })">{{ t('general.cancel') }}</el-button>
        <el-button type="primary" :disabled="!canSave" :loading="isSaving" data-testid="new-save" @click="save">
          {{ t('admin.registryNew_create') }}
        </el-button>
      </div>
    </el-form>
  </div>
</template>

<script setup lang="ts">
import useNotifications from '@/composables/use-notifications'
import { DataHolderService } from '@/services/data-holder/data-holder.service'
import { DataSourceConfigService } from '@/services/data-source-config/data-source-config.service'
import { DataSourceService } from '@/services/data-source/data-source.service'
import type { IDataHolder } from '@/types/data-holder.types'
import { VariableMethod, type IDataSourceConfigCreate } from '@/types/data-source-config.types'
import { DataSourceStatus, getTitleByLanguage, Language, type IDataSource } from '@/types/data-source.types'
import { RouteName } from '@/types/route-name.enum'
import {
  DATA_SOURCE_KEY_REGEX,
  httpStatus,
  MII_HUB_RECORD,
  normalizeDataSourceKey,
  RESERVED_DATA_SOURCE_KEYS,
  suggestedKeyFor,
} from '@/utils/data-source-key.util'
import { localizedText } from '@/utils/localized-text.util'
import { computed, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

enum Way {
  Hub = 'HUB',
  Scratch = 'SCRATCH',
}

/** The API's largest page; approved records are read page by page. */
const PAGE_SIZE = 100

const { t, locale } = useI18n()
const route = useRoute()
const router = useRouter()
const { showErrorMessage, showSuccessMessage } = useNotifications()
const dataSourceService = new DataSourceService()
const dataHolderService = new DataHolderService()
const dataSourceConfigService = new DataSourceConfigService()

const methods = Object.values(VariableMethod)
const way = ref<Way>(Way.Hub)
const hubExternalIdentifier = ref<string | undefined>(undefined)
const approvedRecords = ref<IDataSource[]>([])
const linkedRecords = ref<Set<string>>(new Set())
const dataHolders = ref<IDataHolder[]>([])
const isLoading = ref(false)
const isSaving = ref(false)

const emptyForm = () => ({
  key: '',
  shortName: '',
  nameEn: '',
  nameDe: '',
  descriptionEn: '',
  descriptionDe: '',
  variableMethod: undefined as VariableMethod | undefined,
  firstDataHolderId: undefined as string | undefined,
})
const form = reactive(emptyForm())

/** Approved records still in the Hub that have no data source yet; never the MII record. */
const availableRecords = computed(() =>
  approvedRecords.value.filter(
    (record) =>
      !record.withdrawnAt &&
      record.externalIdentifier !== MII_HUB_RECORD &&
      !linkedRecords.value.has(record.externalIdentifier),
  ),
)

/** The other data holders chosen when the record was approved; the API keeps them after the first one (S1). */
const furtherApprovedHolders = computed(() => {
  if (way.value !== Way.Hub) {
    return []
  }
  const record = approvedRecords.value.find(
    (candidate) => candidate.externalIdentifier === hubExternalIdentifier.value,
  )
  return [...new Set(record?.dataHolderIds ?? [])]
    .filter((id) => id !== form.firstDataHolderId)
    .map((id) => dataHolders.value.find((holder) => holder._id === id))
    .filter((holder): holder is IDataHolder => !!holder)
    .map((holder) => localizedText(holder.name, locale.value))
})

const keyError = computed(() => {
  if (!form.key) {
    return ''
  }
  if (!DATA_SOURCE_KEY_REGEX.test(form.key)) {
    return t('admin.registryNew_keyFormat')
  }
  return RESERVED_DATA_SOURCE_KEYS.includes(form.key) ? t('admin.registryNew_keyReserved', { key: form.key }) : ''
})

const canSave = computed(
  () =>
    !!form.key &&
    !keyError.value &&
    !!form.shortName.trim() &&
    (!!form.nameEn.trim() || !!form.nameDe.trim()) &&
    !!form.variableMethod &&
    !!form.firstDataHolderId &&
    (way.value === Way.Scratch || !!hubExternalIdentifier.value),
)

const textOf = (texts: { language: Language; value: string }[], language: Language): string =>
  texts.find((text) => text.language === language)?.value ?? ''

const fillFromRecord = (externalIdentifier: string | undefined) => {
  const record = approvedRecords.value.find((candidate) => candidate.externalIdentifier === externalIdentifier)
  if (!record) {
    return
  }
  Object.assign(form, {
    key: suggestedKeyFor(record.externalIdentifier) || form.key,
    nameEn: textOf(record.titles, Language.EN),
    nameDe: textOf(record.titles, Language.DE),
    descriptionEn: textOf(record.descriptions, Language.EN),
    descriptionDe: textOf(record.descriptions, Language.DE),
    firstDataHolderId: record.dataHolderIds?.find((id) => dataHolders.value.some((h) => h._id === id)),
  })
}

const onWayChange = () => {
  hubExternalIdentifier.value = undefined
  Object.assign(form, emptyForm())
}

const loadApprovedRecords = async (): Promise<IDataSource[]> => {
  const all: IDataSource[] = []
  for (let page = 1; ; page++) {
    const result = await dataSourceService.searchOverview({
      status: DataSourceStatus.APPROVED,
      page,
      pageSize: PAGE_SIZE,
    })
    all.push(...result.data)
    if (page >= result.totalPages) {
      return all
    }
  }
}

const save = async () => {
  if (!canSave.value) {
    return
  }
  const dataSource: IDataSourceConfigCreate = {
    key: form.key,
    shortName: form.shortName.trim(),
    name: { en: form.nameEn.trim() || undefined, de: form.nameDe.trim() || undefined },
    variableMethod: form.variableMethod as VariableMethod,
    firstDataHolderId: form.firstDataHolderId as string,
  }
  if (form.descriptionEn.trim() || form.descriptionDe.trim()) {
    dataSource.description = {
      en: form.descriptionEn.trim() || undefined,
      de: form.descriptionDe.trim() || undefined,
    }
  }
  if (way.value === Way.Hub) {
    dataSource.hubExternalIdentifier = hubExternalIdentifier.value
  }

  isSaving.value = true
  try {
    const created = await dataSourceConfigService.create(dataSource)
    showSuccessMessage(t('admin.registryNew_created', { key: created.key }))
    await router.push({ name: RouteName.AdminRegistryDetail, params: { key: created.key } })
  } catch (error) {
    console.warn(error)
    showErrorMessage(t(httpStatus(error) === 409 ? 'admin.registryNew_taken' : 'admin.registryNew_saveFailed'))
  } finally {
    isSaving.value = false
  }
}

onMounted(async () => {
  isLoading.value = true
  try {
    const [records, holders, dataSources] = await Promise.all([
      loadApprovedRecords(),
      dataHolderService.getAll(),
      dataSourceConfigService.getMine(),
    ])
    approvedRecords.value = records
    dataHolders.value = holders
    linkedRecords.value = new Set(
      dataSources.map((dataSource) => dataSource.hubExternalIdentifier).filter((id): id is string => !!id),
    )
  } catch (error) {
    console.warn(error)
    showErrorMessage(t('general.errorFetchingData'))
  } finally {
    isLoading.value = false
  }

  // "Create data source" on the Records page opens this page with the record chosen.
  const fromQuery = typeof route.query.hub === 'string' ? route.query.hub : undefined
  if (fromQuery && availableRecords.value.some((record) => record.externalIdentifier === fromQuery)) {
    hubExternalIdentifier.value = fromQuery
    fillFromRecord(fromQuery)
  }
})
</script>

<style lang="scss" scoped>
@use '@/assets/sass/variable' as *;

.admin-registry-new {
  .title {
    font-size: 32px;
    margin: 0 0 24px;
  }

  .form {
    max-width: 960px;
  }

  .wide {
    width: 100%;
  }

  .narrow {
    max-width: 320px;
  }

  .hint {
    width: 100%;
    font-size: 13px;
    color: $gray-900;
  }

  .two-columns {
    display: grid;
    grid-template-columns: 1fr 1fr;
    column-gap: 24px;
  }

  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
}
</style>
