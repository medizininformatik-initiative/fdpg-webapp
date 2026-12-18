<template>
  <!-- Minimal release: what waits for Admin, oldest first, and what was decided. -->
  <div v-loading="isLoading" class="admin-releases" data-testid="admin-releases">
    <h2 class="title">{{ t('sidebar.releases') }}</h2>
    <p class="lead">{{ t('admin.releases_subtitle') }}</p>

    <h3 class="section">{{ t('admin.releases_waiting') }} ({{ waiting.length }})</h3>
    <el-table
      :data="waiting"
      row-key="_id"
      class="releases-table"
      :empty-text="t('admin.releases_nothingWaiting')"
      data-testid="releases-waiting"
      @row-click="open"
    >
      <el-table-column :label="t('admin.releases_dataSource')" width="150">
        <template #default="{ row }">
          <el-tag size="small" disable-transitions>{{ sourceName(row.dataSourceKey) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column :label="t('admin.releases_request')" min-width="230">
        <template #default="{ row }">
          <strong>{{ requestTitle(row) }}</strong>
          <small v-if="note(row)" class="muted block">{{ note(row) }}</small>
        </template>
      </el-table-column>
      <el-table-column :label="t('admin.releases_asked')" width="200">
        <template #default="{ row }">
          {{ getLocaleDateString(row.requestedAt) }}
          <small class="muted block">{{ requesterOf(row) }}</small>
        </template>
      </el-table-column>
      <el-table-column :label="t('admin.releases_changes')" width="220">
        <template #default="{ row }">
          <template v-if="row.kind === ConfigReleaseKind.WaveFile && !row.targetMissing">
            <span class="mono">{{ row.targetName }}</span>
            <small class="muted block">{{
              t('admin.releases_variables', { n: row.targetVariables ?? 0 }, row.targetVariables ?? 0)
            }}</small>
          </template>
          <template v-else-if="row.kind === ConfigReleaseKind.Template && !row.targetMissing">
            <span class="mono">{{ row.targetName }}</span>
          </template>
          <span v-else-if="row.targetMissing" class="muted">{{ t('admin.releases_targetReplaced') }}</span>
          <span
            v-else-if="row.kind === ConfigReleaseKind.FormVersion && formChangeCounts[row._id] !== undefined"
            :data-testid="`release-change-count-${row._id}`"
          >
            {{
              formChangeCounts[row._id] === FIRST_VERSION
                ? t('admin.releases_firstVersion')
                : t('admin.releases_changeCount', { n: formChangeCounts[row._id] }, formChangeCounts[row._id])
            }}
          </span>
          <span v-else class="muted">-</span>
        </template>
      </el-table-column>
      <el-table-column :label="t('admin.releases_status')" width="170">
        <template #default="{ row }">
          <el-tag v-if="row.blocked" size="small" type="danger" data-testid="release-blocked">
            {{ t('admin.releases_blocked') }}
          </el-tag>
          <el-tag v-else size="small" type="warning">{{ t('admin.releases_status_PENDING') }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column width="110" align="right">
        <template #default="{ row }">
          <el-button size="small" type="primary" data-testid="release-review" @click.stop="open(row)">
            {{ t('admin.releaseReview') }}
          </el-button>
        </template>
      </el-table-column>
    </el-table>

    <h3 class="section">{{ t('admin.releases_history') }}</h3>
    <el-table
      :data="decided"
      row-key="_id"
      class="releases-table"
      :empty-text="t('admin.releases_noneYet')"
      data-testid="releases-history"
      @row-click="open"
    >
      <el-table-column :label="t('admin.releases_dataSource')" width="150">
        <template #default="{ row }">
          <el-tag size="small" disable-transitions>{{ sourceName(row.dataSourceKey) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column :label="t('admin.releases_request')" min-width="230">
        <template #default="{ row }">
          <strong>{{ requestTitle(row) }}</strong>
        </template>
      </el-table-column>
      <el-table-column :label="t('admin.releases_outcome')" min-width="260">
        <template #default="{ row }">
          <el-tag size="small" :type="row.status === ConfigReleaseStatus.Released ? 'success' : 'danger'">
            {{ t(`admin.releases_status_${row.status}`) }}
          </el-tag>
          <small class="muted block">
            {{ t('admin.releases_decidedBy', { date: getLocaleDateTimeString(row.decidedAt), user: deciderOf(row) }) }}
          </small>
          <small v-if="row.sendBackReason" class="muted block">{{ row.sendBackReason }}</small>
        </template>
      </el-table-column>
      <el-table-column :label="t('admin.releases_asked')" width="200">
        <template #default="{ row }">
          {{ getLocaleDateString(row.requestedAt) }}
          <small class="muted block">{{ requesterOf(row) }}</small>
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<script setup lang="ts">
import useNotifications from '@/composables/use-notifications'
import { ConfigReleaseService } from '@/services/config-release/config-release.service'
import { DataSourceConfigService } from '@/services/data-source-config/data-source-config.service'
import { FormDefinitionService } from '@/services/form-definition/form-definition.service'
import { ConfigReleaseKind, ConfigReleaseStatus, type IConfigRelease } from '@/types/config-release.types'
import { RouteName } from '@/types/route-name.enum'
import { deciderOf, requesterOf } from '@/utils/config-release.util'
import { getLocaleDateString, getLocaleDateTimeString } from '@/utils/date.util'
import { localizedText } from '@/utils/localized-text.util'
import { compareFormVersions } from '@/utils/form-version-changes'
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

const { t, locale } = useI18n()
const router = useRouter()
const { showErrorMessage } = useNotifications()
const releaseService = new ConfigReleaseService()
const configService = new DataSourceConfigService()
const formDefinitionService = new FormDefinitionService()

const requests = ref<IConfigRelease[]>([])
const shortNames = ref<Record<string, string>>({})
const isLoading = ref(false)

/** The API lists oldest first, which is the order Admin works through. */
const waiting = computed(() => requests.value.filter((row) => row.status === ConfigReleaseStatus.Pending))

/** The history shows the latest decision first. */
const decided = computed(() =>
  requests.value
    .filter((row) => row.status !== ConfigReleaseStatus.Pending)
    .slice()
    .sort((a, b) => String(b.decidedAt ?? b.requestedAt).localeCompare(String(a.decidedAt ?? a.requestedAt))),
)

const sourceName = (key: string) => shortNames.value[key] ?? key

const note = (request: IConfigRelease) => localizedText(request.changeNote, locale.value)

const waveText = (request: IConfigRelease) =>
  request.wave ? t('admin.releases_wave', { wave: request.wave }) : t('admin.releases_noWave')

/**
 * The version a wave file brings with it; for a form version or a template, the number the release gives, gave or
 * would have given before the send-back. A request sent back before the API kept that number has none.
 */
const versionText = (request: IConfigRelease) =>
  request.kind === ConfigReleaseKind.WaveFile
    ? (request.targetVersion ?? '?')
    : (request.releasedVersion ?? request.sentBackVersion ?? request.nextVersion)

const requestTitle = (request: IConfigRelease) => {
  const params = {
    source: sourceName(request.dataSourceKey),
    kind: t(`admin.releases_kind_${request.kind}`),
    version: versionText(request),
    wave: waveText(request),
  }
  if (request.kind === ConfigReleaseKind.WaveFile) {
    return t('admin.releases_titleWave', params)
  }
  return t(params.version === undefined ? 'admin.releases_titleNoVersion' : 'admin.releases_title', params)
}

/**
 * The number of changes of each waiting form version, counted as its "Changes" tab counts them: the requested
 * version against the one before it, with the basic-field catalogue (18 December 2026: the column showed
 * "-"). A row that cannot be counted keeps "-"; the detail page still shows its changes.
 */
const FIRST_VERSION = -1
const formChangeCounts = ref<Record<string, number>>({})

const countFormChanges = async (rows: IConfigRelease[]) => {
  const forms = rows.filter(
    (row) =>
      row.kind === ConfigReleaseKind.FormVersion &&
      row.status === ConfigReleaseStatus.Pending &&
      !row.targetMissing &&
      row.nextVersion !== undefined,
  )
  if (!forms.length) {
    return
  }
  try {
    const catalogue = await formDefinitionService.getBasicFields()
    await Promise.all(
      forms.map(async (row) => {
        const base = row.nextVersion! - 1
        if (base < 1) {
          formChangeCounts.value[row._id] = FIRST_VERSION
          return
        }
        try {
          const [detail, baseForm] = await Promise.all([
            releaseService.getOne(row._id),
            formDefinitionService.getVersion(row.dataSourceKey, base),
          ])
          if (detail.formVersion) {
            formChangeCounts.value[row._id] = compareFormVersions(
              baseForm,
              detail.formVersion,
              catalogue,
              locale.value,
            ).length
          }
        } catch {
          // The row keeps "-".
        }
      }),
    )
  } catch {
    // Without the catalogue no row is counted; every row keeps "-".
  }
}

const open = (request: IConfigRelease) => {
  router.push({ name: RouteName.AdminReleaseDetail, params: { id: request._id } })
}

onMounted(async () => {
  isLoading.value = true
  try {
    const [rows, dataSources] = await Promise.all([releaseService.getAll(), configService.getMine()])
    requests.value = rows
    void countFormChanges(rows)
    shortNames.value = Object.fromEntries(
      dataSources.filter((source) => source.shortName).map((source) => [source.key, source.shortName as string]),
    )
  } catch {
    showErrorMessage(t('general.errorFetchingData'))
  } finally {
    isLoading.value = false
  }
})
</script>

<style lang="scss" scoped>
@use '@/assets/sass/variable' as *;

.admin-releases {
  .title {
    font-size: 32px;
    margin-top: 0;
    margin-bottom: 8px;
  }

  .lead {
    margin: 0 0 24px;
  }

  .section {
    margin: 32px 0 8px;
  }

  .muted {
    color: $gray-900;
  }

  .block {
    display: block;
  }

  .mono {
    font-family: monospace;
  }

  .releases-table :deep(.el-table__row) {
    cursor: pointer;
  }
}
</style>
