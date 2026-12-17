<template>
  <div class="data-source-admin-home" v-loading="isLoading">
    <div class="header">
      <div class="lead">
        <h2 class="title">{{ t('sidebar.myDataSource') }}</h2>
      </div>
      <div v-if="keys.length > 0" class="switch" data-testid="data-source-switch">
        <span class="switch__label">{{ t('general.dataSource') }}</span>
        <el-select
          v-if="keys.length > 1"
          :model-value="selectedKey"
          :aria-label="t('general.dataSourceYouWorkOn')"
          class="switch__select"
          @update:model-value="selectKey"
        >
          <el-option v-for="key in keys" :key="key" :label="key" :value="key" />
        </el-select>
        <strong v-else class="switch__single">{{ selectedKey }}</strong>
      </div>
    </div>

    <!-- FDPG-13: the start page. Whether researchers see the data source, the steps before they do, what waits for
         Admin, and the way to the form, the variables and the data holders. -->
    <template v-if="!loadFailed && selectedKey">
      <p v-if="sourceName" class="source-name" data-testid="ds-home-name">{{ sourceName }}</p>

      <section class="box status" data-testid="ds-home-status">
        <div class="visibility" data-testid="ds-home-visibility" :data-visible="isVisible">
          <i :class="isVisible ? 'bi bi-eye-fill is-ok' : 'bi bi-eye-slash-fill is-off'" aria-hidden="true" />
          <div>
            <strong>{{ isVisible ? t('admin.dsHome_visible') : t('admin.dsHome_notVisible') }}</strong>
            <p class="hint">
              {{
                isVisible
                  ? t('admin.dsHome_visibleHint', { name: shortName })
                  : t('admin.registryDetail_beforeResearchersHint')
              }}
            </p>
          </div>
        </div>

        <div class="checklist" data-testid="ds-home-readiness">
          <h3>{{ t('admin.registryDetail_beforeResearchers') }}</h3>
          <p v-if="noRecord" class="hint" data-testid="ds-home-no-record">{{ t('admin.dsHome_noRecord') }}</p>
          <p v-else-if="readinessFailed" class="hint" data-testid="ds-home-readiness-failed">
            {{ t('general.errorFetchingData') }}
          </p>
          <ol v-else-if="readiness" class="readiness">
            <li
              v-for="step in readiness.steps"
              :key="step.item"
              :class="`readiness__step is-${step.state.toLowerCase()}`"
              :data-testid="`ds-home-step-${step.item}`"
              :data-state="step.state"
            >
              <span class="readiness__icon" aria-hidden="true">
                <i :class="readinessIcon(step.state)" />
              </span>
              <span>
                {{ t(`admin.registryDetail_step_${step.item}`) }}
                <span v-if="step.item === ReadinessItem.VariablesReleased && !readiness.variablesNeeded" class="hint">
                  ({{ t('admin.registryDetail_stepNotNeededMethodC') }})
                </span>
                <span class="readiness__state">{{ t(`admin.registryDetail_state_${step.state}`) }}</span>
                <small v-if="step.item === READINESS_ACTIVE && step.state === ReadinessState.Missing" class="hint">
                  {{ t('admin.dsHome_activeByAdmin') }}
                </small>
                <router-link
                  v-if="stepRoute(step) && step.state !== ReadinessState.Done"
                  :to="{ name: stepRoute(step) }"
                  class="readiness__link"
                >
                  {{ t(stepLinkLabel(step)) }}
                </router-link>
              </span>
            </li>
          </ol>
        </div>
      </section>

      <section class="box" data-testid="ds-home-waiting">
        <h3>{{ t('admin.releases_waiting') }}</h3>
        <p v-if="releasesFailed" class="hint" data-testid="ds-home-waiting-failed">
          {{ t('general.errorFetchingData') }}
        </p>
        <p v-else-if="waiting.length === 0" class="hint" data-testid="ds-home-nothing-waiting">
          {{ t('admin.releases_nothingWaiting') }}
        </p>
        <ul v-else class="waiting">
          <li v-for="request in waiting" :key="request._id" data-testid="ds-home-waiting-item">
            <span>{{ requestTitle(request) }}</span>
            <span class="hint">{{ t('admin.releases_asked') }} {{ getLocaleDateString(request.requestedAt) }}</span>
          </li>
        </ul>
      </section>

      <nav class="work-on" :aria-label="t('sidebar.myDataSource')">
        <el-button data-testid="ds-home-form" @click="router.push({ name: RouteName.DataSourceAdminForm })">
          <i class="bi bi-ui-checks" aria-hidden="true" />&nbsp;{{ t('sidebar.formEditor') }}
        </el-button>
        <el-button data-testid="ds-home-variables" @click="router.push({ name: RouteName.DataSourceAdminVariables })">
          <i class="bi bi-table" aria-hidden="true" />&nbsp;{{ t('sidebar.variables') }}
        </el-button>
        <el-button data-testid="ds-home-holders" @click="router.push({ name: RouteName.DataSourceAdminHolders })">
          <i class="bi bi-building" aria-hidden="true" />&nbsp;{{ t('sidebar.dataHolders') }}
        </el-button>
      </nav>
    </template>

    <el-empty
      v-if="!isLoading && loadFailed"
      data-testid="data-source-admin-load-failed"
      :description="t('general.errorFetchingData')"
    />
    <el-empty
      v-else-if="!isLoading && !selectedKey"
      data-testid="data-source-admin-no-access"
      :description="t('dashboard.noDataSourceAccessTitle')"
    >
      <p class="hint">{{ t('dashboard.noDataSourceAccessText') }}</p>
    </el-empty>
  </div>
</template>

<script setup lang="ts">
import useNotifications from '@/composables/use-notifications'
import { ConfigReleaseService } from '@/services/config-release/config-release.service'
import { DataSourceConfigService } from '@/services/data-source-config/data-source-config.service'
import { ConfigReleaseKind, ConfigReleaseStatus, type IConfigRelease } from '@/types/config-release.types'
import {
  READINESS_ACTIVE,
  ReadinessItem,
  ReadinessState,
  type IDataSourceConfig,
  type IDataSourceReadiness,
  type IReadinessStep,
} from '@/types/data-source-config.types'
import { RouteName } from '@/types/route-name.enum'
import { pickDataSourceKey, SELECTED_DATA_SOURCE_STORAGE } from '@/utils/data-source-admin-key.util'
import { getLocaleDateString } from '@/utils/date.util'
import { localizedText } from '@/utils/localized-text.util'
import axios from 'axios'
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

const { t, locale } = useI18n()
const router = useRouter()
const { showErrorMessage } = useNotifications()
const service = new DataSourceConfigService()
const releaseService = new ConfigReleaseService()

const keys = ref<string[]>([])
const selectedKey = ref<string | undefined>(undefined)
const record = ref<IDataSourceConfig | undefined>(undefined)
const readiness = ref<IDataSourceReadiness | null>(null)
const readinessFailed = ref(false)
// The key is assigned, but Admin has not created the data source in the registry yet (the readiness answers 404).
const noRecord = ref(false)
const waiting = ref<IConfigRelease[]>([])
const releasesFailed = ref(false)
const isLoading = ref(false)
// The API could not be asked (network, server error). Distinct from "no data source": nothing is
// known about the account's access, so the remembered choice is kept.
const loadFailed = ref(false)

const shortName = computed(() => record.value?.shortName || selectedKey.value || '')
const sourceName = computed(() => localizedText(record.value?.name, locale.value))

// Researchers see the data source while Admin's "Active" switch is on: the server lets it be switched on only when
// every other step is done (FDPG-26).
const isVisible = computed(
  () =>
    readiness.value?.steps.some((step) => step.item === READINESS_ACTIVE && step.state === ReadinessState.Done) ??
    false,
)

const readinessIcon = (state: ReadinessState) =>
  ({
    [ReadinessState.Done]: 'bi bi-check-circle-fill',
    [ReadinessState.Missing]: 'bi bi-circle',
    [ReadinessState.Unknown]: 'bi bi-question-circle',
  })[state]

/** The page where the DataSourceAdmin does a step; the account and "Active" steps are not theirs. */
const stepRoute = (step: IReadinessStep): RouteName | undefined => {
  if (step.item === ReadinessItem.FormVersionReleased) {
    return RouteName.DataSourceAdminForm
  }
  if (step.item === ReadinessItem.VariablesReleased && readiness.value?.variablesNeeded) {
    return RouteName.DataSourceAdminVariables
  }
  return undefined
}

const stepLinkLabel = (step: IReadinessStep) =>
  step.item === ReadinessItem.FormVersionReleased ? 'sidebar.formEditor' : 'sidebar.variables'

const versionText = (request: IConfigRelease) =>
  request.kind === ConfigReleaseKind.WaveFile ? (request.targetVersion ?? '?') : (request.nextVersion ?? '?')

const requestTitle = (request: IConfigRelease) => {
  const params = {
    source: shortName.value,
    kind: t(`admin.releases_kind_${request.kind}`),
    version: versionText(request),
    wave: request.wave ? t('admin.releases_wave', { wave: request.wave }) : t('admin.releases_noWave'),
  }
  return request.kind === ConfigReleaseKind.WaveFile
    ? t('admin.releases_titleWave', params)
    : t('admin.releases_title', params)
}

const loadReadiness = async (key: string) => {
  readiness.value = null
  readinessFailed.value = false
  noRecord.value = false
  try {
    readiness.value = await service.getReadiness(key)
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      noRecord.value = true
    } else {
      readinessFailed.value = true
    }
  }
}

const loadWaiting = async (key: string) => {
  waiting.value = []
  releasesFailed.value = false
  try {
    waiting.value = await releaseService.getAll({ source: key, status: ConfigReleaseStatus.Pending })
  } catch {
    releasesFailed.value = true
  }
}

const failLoading = () => {
  loadFailed.value = true
  showErrorMessage(t('general.errorFetchingData'))
}

const selectKey = async (key: string) => {
  isLoading.value = true
  try {
    const opened = await service.getOne(key)
    selectedKey.value = opened.key
    record.value = opened
    localStorage.setItem(SELECTED_DATA_SOURCE_STORAGE, opened.key)
    await Promise.all([loadReadiness(opened.key), loadWaiting(opened.key)])
  } catch (error) {
    selectedKey.value = undefined
    record.value = undefined
    if (axios.isAxiosError(error) && error.response?.status === 403) {
      // The key is no longer assigned to the account.
      localStorage.removeItem(SELECTED_DATA_SOURCE_STORAGE)
    } else {
      failLoading()
    }
  } finally {
    isLoading.value = false
  }
}

onMounted(async () => {
  isLoading.value = true
  try {
    keys.value = (await service.getMine()).map((item) => item.key)
  } catch {
    keys.value = []
    failLoading()
    return
  } finally {
    isLoading.value = false
  }

  if (keys.value.length === 0) {
    localStorage.removeItem(SELECTED_DATA_SOURCE_STORAGE)
    return
  }
  await selectKey(pickDataSourceKey(keys.value)!)
})
</script>

<style lang="scss" scoped>
.data-source-admin-home {
  .header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16px;
    margin-bottom: 24px;

    .lead .title {
      font-size: 32px;
      margin-top: 0;
      margin-bottom: 3px;
    }
  }

  .switch {
    display: flex;
    align-items: center;
    gap: 8px;

    &__select {
      width: 260px;
    }
  }

  > .el-empty .hint {
    max-width: 560px;
    margin: 0 auto;
  }

  .source-name {
    margin: -16px 0 16px;
    color: var(--el-text-color-secondary);
  }

  .hint {
    color: var(--el-text-color-secondary);
    margin: 4px 0 0;
  }

  .box {
    border: 1px solid var(--el-border-color);
    border-radius: 6px;
    padding: 16px 20px;
    margin-bottom: 16px;

    h3 {
      margin: 0 0 8px;
      font-size: 16px;
    }
  }

  .status {
    display: grid;
    grid-template-columns: minmax(220px, 1fr) 2fr;
    gap: 24px;

    @media (max-width: 900px) {
      grid-template-columns: 1fr;
    }
  }

  .visibility {
    display: flex;
    gap: 12px;
    align-items: flex-start;

    > i {
      font-size: 28px;
      line-height: 1;
    }

    .is-ok {
      color: var(--el-color-success);
    }

    .is-off {
      color: var(--el-text-color-secondary);
    }
  }

  .readiness {
    list-style: none;
    margin: 0;
    padding: 0;

    &__step {
      display: flex;
      gap: 8px;
      align-items: baseline;
      padding: 4px 0;
    }

    &__step.is-done &__icon {
      color: var(--el-color-success);
    }

    &__step.is-unknown &__icon {
      color: var(--el-color-warning);
    }

    &__state {
      margin-left: 8px;
      font-size: 12px;
      text-transform: uppercase;
      color: var(--el-text-color-secondary);
    }

    &__link {
      margin-left: 8px;
    }

    small.hint {
      display: block;
    }
  }

  .waiting {
    list-style: none;
    margin: 0;
    padding: 0;

    li {
      display: flex;
      justify-content: space-between;
      gap: 16px;
      padding: 6px 0;
      border-top: 1px solid var(--el-border-color-lighter);

      &:first-child {
        border-top: none;
      }
    }

    .hint {
      margin: 0;
    }
  }

  .work-on {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
}
</style>
