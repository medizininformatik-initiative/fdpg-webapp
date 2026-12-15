<template>
  <!-- F1: one data source in the registry: settings, key change while in setup, the "Active" switch
    (prototype #/admin/registry/:key). FDPG-26 adds "Before researchers see it". -->
  <div class="admin-registry-detail" data-testid="admin-registry-detail" v-loading="isLoading">
    <div class="header">
      <h2 class="title">{{ t('sidebar.registry') }} · {{ dataSource?.key ?? dataSourceKey }}</h2>
      <div v-if="dataSource" class="switch">
        <el-tag :type="statusTagType" data-testid="detail-status">
          {{ t(`admin.registry_status_${dataSource.status}`) }}
        </el-tag>
        <el-switch
          :model-value="dataSource.status === DataSourceConfigStatus.Active"
          :loading="isSwitching"
          :active-text="t('admin.registryDetail_active')"
          data-testid="detail-active"
          @update:model-value="onSwitchChange"
        />
      </div>
    </div>

    <el-empty v-if="!isLoading && !dataSource" :description="t('admin.registryDetail_notFound')" />

    <template v-if="dataSource">
      <section class="section">
        <h3>{{ t('admin.registryDetail_settings') }}</h3>
        <el-form label-position="top" class="form" @submit.prevent="saveSettings">
          <el-form-item :label="t('admin.registry_key')">
            <div class="key-row">
              <strong data-testid="detail-key">{{ dataSource.key }}</strong>
              <el-button
                v-if="dataSource.status === DataSourceConfigStatus.InSetup"
                size="small"
                data-testid="detail-change-key"
                @click="openKeyChange"
              >
                {{ t('admin.registryDetail_changeKey') }}
              </el-button>
              <span v-else class="hint">{{ t('admin.registryDetail_keyFixed') }}</span>
            </div>
          </el-form-item>
          <el-form-item :label="t('admin.registry_shortName')">
            <el-input v-model="settings.shortName" maxlength="20" show-word-limit class="narrow" />
          </el-form-item>
          <div class="two-columns">
            <el-form-item :label="t('admin.registryNew_nameEn')">
              <el-input v-model="settings.nameEn" data-testid="detail-name-en" />
            </el-form-item>
            <el-form-item :label="t('admin.registryNew_nameDe')">
              <el-input v-model="settings.nameDe" />
            </el-form-item>
            <el-form-item :label="t('admin.registryNew_descriptionEn')">
              <el-input v-model="settings.descriptionEn" type="textarea" :rows="4" />
            </el-form-item>
            <el-form-item :label="t('admin.registryNew_descriptionDe')">
              <el-input v-model="settings.descriptionDe" type="textarea" :rows="4" />
            </el-form-item>
          </div>
          <!-- FDPG-31: the questionnaire warning of page 3 leaves out the variables that list this questionnaire. -->
          <el-form-item
            v-if="dataSource.variableMethod === VariableMethod.B"
            :label="t('admin.registryDetail_questionnaireAnsweredByAll')"
          >
            <el-input
              v-model="settings.questionnaireAnsweredByAll"
              maxlength="50"
              class="narrow"
              data-testid="detail-questionnaire-answered-by-all"
            />
            <div class="hint">{{ t('admin.registryDetail_questionnaireAnsweredByAllHint') }}</div>
          </el-form-item>
          <div class="actions">
            <el-button
              type="primary"
              :disabled="!canSaveSettings"
              :loading="isSaving"
              data-testid="detail-save"
              @click="saveSettings"
            >
              {{ t('general.save') }}
            </el-button>
          </div>
        </el-form>
      </section>

      <section class="section">
        <h3>{{ t('admin.registryDetail_about') }}</h3>
        <dl class="details">
          <dt>{{ t('admin.registry_method') }}</dt>
          <dd>{{ t(`admin.registry_methodLong_${dataSource.variableMethod}`) }}</dd>
          <dt>{{ t('admin.registryNew_firstDataHolder') }}</dt>
          <dd>{{ firstDataHolderName || dataSource.firstDataHolderId }}</dd>
          <dt>{{ t('admin.registry_hubRecord') }}</dt>
          <dd>
            <span v-if="!dataSource.hubExternalIdentifier" class="hint">{{ t('admin.registry_byHand') }}</span>
            <template v-else>
              {{ dataSource.hubExternalIdentifier }}
              <div v-if="dataSource.hubWithdrawnAt" class="withdrawn" data-testid="detail-withdrawn">
                {{ t('admin.registry_withdrawnOn', { date: getLocaleDateString(dataSource.hubWithdrawnAt) }) }}
              </div>
            </template>
          </dd>
          <template v-if="hubRecord && !dataSource.hubWithdrawnAt">
            <dt>{{ t('admin.records_keywords') }}</dt>
            <dd>{{ (hubRecord.keywords ?? []).join(', ') || '–' }}</dd>
            <dt>{{ t('admin.records_contributorsInHub') }}</dt>
            <dd>
              <span v-if="!(hubRecord.contributorOrganisations ?? []).length">
                {{ t('admin.records_noContributors') }}
              </span>
              <div v-for="contributor in hubRecord.contributorOrganisations" :key="contributor.name">
                {{ contributor.name }}
                <span v-if="contributor.role" class="hint">({{ contributor.role }})</span>
              </div>
            </dd>
          </template>
        </dl>
      </section>
    </template>

    <el-dialog
      v-model="isKeyChangeOpen"
      :title="t('admin.registryDetail_changeKey')"
      width="600px"
      append-to-body
      data-testid="key-change-dialog"
    >
      <p>{{ t('admin.registryDetail_keyChangeIntro') }}</p>
      <el-form label-position="top" @submit.prevent="changeKey">
        <el-form-item :label="t('admin.registryDetail_newKey')" :error="newKeyError">
          <el-input
            v-model="newKey"
            maxlength="12"
            class="narrow"
            data-testid="key-change-input"
            @input="newKey = normalizeDataSourceKey(newKey)"
          />
        </el-form-item>
      </el-form>
      <div v-loading="isLoadingAccounts" class="accounts">
        <el-alert
          v-if="accountsFailed"
          type="warning"
          :closable="false"
          :title="t('admin.registryDetail_accountsFailed')"
          data-testid="key-change-accounts-failed"
        />
        <el-alert
          v-else-if="accounts.length"
          type="warning"
          :closable="false"
          :title="t('admin.registryDetail_accountsWarning', { key: dataSource?.key })"
          data-testid="key-change-accounts"
        >
          <ul class="account-list">
            <li v-for="account in accounts" :key="account.username">
              {{ account.username }}
              <span v-if="account.firstName || account.lastName">
                ({{ [account.firstName, account.lastName].filter(Boolean).join(' ') }})
              </span>
              · {{ account.roles.join(', ') }}
            </li>
          </ul>
        </el-alert>
        <p v-else-if="!isLoadingAccounts" class="hint" data-testid="key-change-no-accounts">
          {{ t('admin.registryDetail_noAccounts') }}
        </p>
      </div>
      <template #footer>
        <el-button @click="isKeyChangeOpen = false">{{ t('general.cancel') }}</el-button>
        <el-button
          type="primary"
          :disabled="!canChangeKey"
          :loading="isSaving"
          data-testid="key-change-save"
          @click="changeKey"
        >
          {{ t('admin.registryDetail_changeKey') }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import useNotifications from '@/composables/use-notifications'
import { DataHolderService } from '@/services/data-holder/data-holder.service'
import { DataSourceConfigService } from '@/services/data-source-config/data-source-config.service'
import { DataSourceService } from '@/services/data-source/data-source.service'
import type { IDataHolder } from '@/types/data-holder.types'
import {
  DataSourceConfigStatus,
  type IDataSourceConfig,
  type IDataSourceKeyAccount,
  ReadinessItem,
  VariableMethod,
} from '@/types/data-source-config.types'
import type { IDataSource } from '@/types/data-source.types'
import { RouteName } from '@/types/route-name.enum'
import {
  DATA_SOURCE_KEY_REGEX,
  httpStatus,
  normalizeDataSourceKey,
  RESERVED_DATA_SOURCE_KEYS,
} from '@/utils/data-source-key.util'
import { getLocaleDateString } from '@/utils/date.util'
import { localizedText } from '@/utils/localized-text.util'
import axios from 'axios'
import { ElMessageBox } from 'element-plus'
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

const { t, locale } = useI18n()
const { showErrorMessage, showSuccessMessage } = useNotifications()
const configService = new DataSourceConfigService()
const dataHolderService = new DataHolderService()
const dataSourceService = new DataSourceService()

// The route passes the data source's key as the prop `key`, which Vue reserves; read it from the route.
const route = useRoute()
const router = useRouter()
const dataSourceKey = computed(() => String(route.params.key ?? ''))

const dataSource = ref<IDataSourceConfig | null>(null)
const hubRecord = ref<IDataSource | null>(null)
const dataHolders = ref<IDataHolder[]>([])
const isLoading = ref(false)
const isSaving = ref(false)
const isSwitching = ref(false)
const settings = reactive({
  shortName: '',
  nameEn: '',
  nameDe: '',
  descriptionEn: '',
  descriptionDe: '',
  questionnaireAnsweredByAll: '',
})

const isKeyChangeOpen = ref(false)
const newKey = ref('')
const accounts = ref<IDataSourceKeyAccount[]>([])
const isLoadingAccounts = ref(false)
const accountsFailed = ref(false)

const statusTagType = computed(() => {
  if (dataSource.value?.status === DataSourceConfigStatus.Active) {
    return 'success'
  }
  return dataSource.value?.status === DataSourceConfigStatus.Paused ? 'warning' : 'info'
})

const firstDataHolderName = computed(() => {
  const holder = dataHolders.value.find((candidate) => candidate._id === dataSource.value?.firstDataHolderId)
  return holder ? localizedText(holder.name, locale.value) : ''
})

const canSaveSettings = computed(
  () => !!settings.shortName.trim() && (!!settings.nameEn.trim() || !!settings.nameDe.trim()),
)

const newKeyError = computed(() => {
  if (!newKey.value) {
    return ''
  }
  if (!DATA_SOURCE_KEY_REGEX.test(newKey.value)) {
    return t('admin.registryNew_keyFormat')
  }
  return RESERVED_DATA_SOURCE_KEYS.includes(newKey.value)
    ? t('admin.registryNew_keyReserved', { key: newKey.value })
    : ''
})

const canChangeKey = computed(
  () => !!newKey.value && !newKeyError.value && newKey.value !== dataSource.value?.key && !isLoadingAccounts.value,
)

const show = (loaded: IDataSourceConfig) => {
  dataSource.value = loaded
  Object.assign(settings, {
    shortName: loaded.shortName ?? '',
    nameEn: loaded.name?.en ?? '',
    nameDe: loaded.name?.de ?? '',
    descriptionEn: loaded.description?.en ?? '',
    descriptionDe: loaded.description?.de ?? '',
    questionnaireAnsweredByAll: loaded.questionnaireAnsweredByAll ?? '',
  })
}

const load = async () => {
  isLoading.value = true
  dataSource.value = null
  hubRecord.value = null
  try {
    const [loaded, holders] = await Promise.all([configService.getOne(dataSourceKey.value), dataHolderService.getAll()])
    show(loaded)
    dataHolders.value = holders
    if (loaded.hubExternalIdentifier && !loaded.hubWithdrawnAt) {
      hubRecord.value = await dataSourceService.getByExternalIdentifier(loaded.hubExternalIdentifier)
    }
  } catch (error) {
    console.warn(error)
    if (httpStatus(error) !== 404) {
      showErrorMessage(t('general.errorFetchingData'))
    }
  } finally {
    isLoading.value = false
  }
}

const saveSettings = async () => {
  if (!dataSource.value || !canSaveSettings.value) {
    return
  }
  isSaving.value = true
  try {
    show(
      await configService.update(dataSource.value.key, {
        shortName: settings.shortName.trim(),
        name: { en: settings.nameEn.trim() || undefined, de: settings.nameDe.trim() || undefined },
        description: { en: settings.descriptionEn.trim() || undefined, de: settings.descriptionDe.trim() || undefined },
        ...(dataSource.value.variableMethod === VariableMethod.B
          ? { questionnaireAnsweredByAll: settings.questionnaireAnsweredByAll.trim() }
          : {}),
      }),
    )
    showSuccessMessage(t('admin.registryDetail_saved'))
  } catch (error) {
    console.warn(error)
    showErrorMessage(t('admin.registryDetail_saveFailed'))
  } finally {
    isSaving.value = false
  }
}

const switchActive = async (active: boolean) => {
  if (!dataSource.value) {
    return
  }
  // The first switch-on fixes the key for good.
  if (active && dataSource.value.status === DataSourceConfigStatus.InSetup) {
    try {
      await ElMessageBox.confirm(t('admin.registryDetail_firstSwitchOn'), t('admin.registryDetail_active'), {
        type: 'warning',
        confirmButtonText: t('admin.registryDetail_switchOn'),
        cancelButtonText: t('general.cancel'),
      })
    } catch {
      return
    }
  }
  isSwitching.value = true
  try {
    show(await configService.setActive(dataSource.value.key, active))
  } catch (error) {
    console.warn(error)
    const missing = httpStatus(error) === 409 ? missingBeforeResearchers(error) : []
    if (missing.length) {
      showErrorMessage(
        [t('admin.registryDetail_notReady'), ...missing.map((item) => t(`admin.registryDetail_missing_${item}`))].join(
          ' ',
        ),
      )
    } else {
      showErrorMessage(t('admin.registryDetail_switchFailed'))
    }
  } finally {
    isSwitching.value = false
  }
}

/** What the API says is still missing before researchers can choose the data source (FDPG-26). */
const missingBeforeResearchers = (error: unknown): ReadinessItem[] => {
  const missing = axios.isAxiosError(error) ? error.response?.data?.missing : undefined
  return Array.isArray(missing)
    ? missing.filter((item): item is ReadinessItem => Object.values(ReadinessItem).includes(item))
    : []
}

const onSwitchChange = (value: string | number | boolean) => switchActive(Boolean(value))

const openKeyChange = async () => {
  if (!dataSource.value) {
    return
  }
  newKey.value = ''
  accounts.value = []
  accountsFailed.value = false
  isKeyChangeOpen.value = true
  isLoadingAccounts.value = true
  try {
    accounts.value = await configService.getAccounts(dataSource.value.key)
  } catch (error) {
    console.warn(error)
    accountsFailed.value = true
  } finally {
    isLoadingAccounts.value = false
  }
}

const changeKey = async () => {
  if (!dataSource.value || !canChangeKey.value) {
    return
  }
  isSaving.value = true
  try {
    const changed = await configService.changeKey(dataSource.value.key, newKey.value)
    isKeyChangeOpen.value = false
    showSuccessMessage(t('admin.registryDetail_keyChanged', { key: changed.key }))
    await router.replace({ name: RouteName.AdminRegistryDetail, params: { key: changed.key } })
  } catch (error) {
    console.warn(error)
    showErrorMessage(
      t(httpStatus(error) === 409 ? 'admin.registryDetail_keyTakenOrFixed' : 'admin.registryDetail_saveFailed'),
    )
  } finally {
    isSaving.value = false
  }
}

// Also reloads after a key change, which moves the page to the new key.
watch(dataSourceKey, load, { immediate: true })
</script>

<style lang="scss" scoped>
@use '@/assets/sass/variable' as *;

.admin-registry-detail {
  .header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 24px;
  }

  .title {
    font-size: 32px;
    margin: 0;
  }

  .switch {
    display: flex;
    align-items: center;
    gap: 16px;
  }

  .section {
    margin-bottom: 32px;

    h3 {
      margin: 0 0 16px;
    }
  }

  .form {
    max-width: 960px;
  }

  .narrow {
    max-width: 320px;
  }

  .two-columns {
    display: grid;
    grid-template-columns: 1fr 1fr;
    column-gap: 24px;
  }

  .actions {
    display: flex;
    justify-content: flex-end;
  }

  .key-row {
    display: flex;
    align-items: center;
    gap: 16px;
  }

  .hint {
    font-size: 13px;
    color: $gray-900;
  }

  .withdrawn {
    color: $error;
  }

  .details {
    display: grid;
    grid-template-columns: 200px 1fr;
    gap: 8px 16px;

    dt {
      font-weight: 600;
    }

    dd {
      margin: 0;
    }
  }
}

.accounts {
  min-height: 40px;
}

.account-list {
  margin: 8px 0 0;
  padding-left: 18px;
}
</style>
