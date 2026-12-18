<template>
  <!-- FDPG-57: the data holders of one data source and the people of each (prototype HolderManager). Used by the
    DataSourceAdmin's page /ds/holders and by Admin's page /admin/registry/:key/holders: Admin can make the same
    changes (TMF, 4 December 2026). Every change, by either role, appears under "Changes". -->
  <div class="holder-manager" data-testid="holder-manager" v-loading="isLoading">
    <div class="header">
      <div>
        <h2 class="title">
          {{ t('admin.dsHolders_title') }}<template v-if="page">: {{ page.shortName }}</template>
        </h2>
        <p class="lead">{{ t('admin.dsHolders_lead') }}</p>
      </div>
      <el-button type="primary" :disabled="!page" data-testid="holders-add-open" @click="openAdd">
        {{ t('admin.dsHolders_add') }}
      </el-button>
    </div>

    <el-alert
      v-if="page?.peopleUnavailable"
      type="warning"
      :closable="false"
      :title="t('admin.dsHolders_peopleUnavailable')"
      class="block"
      data-testid="holders-people-unavailable"
    />

    <el-table
      v-if="page"
      :data="page.holders"
      row-key="_id"
      stripe
      :empty-text="t('admin.dsHolders_empty')"
      data-testid="holders-of-source"
    >
      <el-table-column :label="t('admin.dsHolders_column_holder')" min-width="220">
        <template #default="{ row }">
          <strong>{{ holderName(row.name) }}</strong>
          <div class="muted small">{{ originText(row) }}</div>
        </template>
      </el-table-column>
      <el-table-column :label="t('admin.dsHolders_column_inSource')" min-width="200">
        <template #default="{ row }">
          <el-tag v-if="row.first" type="info" :data-testid="`holder-first-${row._id}`">
            {{ t('admin.dsHolders_firstSetByAdmin') }}
          </el-tag>
          <span v-else-if="row.addedAt">
            {{ t('admin.dsHolders_addedBy', { name: row.addedByName || '–' }) }}
            <div class="muted small">{{ getLocaleDateString(row.addedAt) }}</div>
          </span>
        </template>
      </el-table-column>
      <el-table-column :label="t('admin.dsHolders_column_people')" min-width="240">
        <template #default="{ row }">
          <span v-if="!row.people.length" class="muted">{{ t('admin.dsHolders_nobodyMapped') }}</span>
          <div v-for="person in row.people" :key="person.id" :data-testid="`holder-person-${person.id}`">
            {{ personName(person) }}
            <el-tag v-if="!person.hasAccess && !page.peopleUnavailable" size="small" type="warning">
              {{ t('admin.dsHolders_noLongerHasAccess') }}
            </el-tag>
          </div>
          <el-button link type="primary" :data-testid="`holder-people-${row._id}`" @click="openPeople(row)">
            {{ t('admin.dsHolders_assignPeople') }}
          </el-button>
        </template>
      </el-table-column>
      <el-table-column fixed="right" :label="t('general.operations')" width="110">
        <template #default="{ row }">
          <el-tooltip :content="t('admin.dsHolders_firstCannotBeRemoved')" :disabled="!row.first" placement="left">
            <span>
              <el-button
                link
                type="danger"
                :icon="Delete"
                :disabled="row.first"
                :aria-label="`${t('admin.dsHolders_remove')} ${holderName(row.name)}`"
                :data-testid="`holder-remove-${row._id}`"
                @click="openRemove(row)"
              />
            </span>
          </el-tooltip>
        </template>
      </el-table-column>
    </el-table>
    <p v-if="page" class="muted small">{{ t('admin.dsHolders_missingOneHint') }}</p>

    <section v-if="page" class="changes">
      <h3>{{ t('admin.dsHolders_changes') }}</h3>
      <p v-if="!page.changes.length" class="muted" data-testid="holders-no-changes">
        {{ t('admin.dsHolders_noChanges') }}
      </p>
      <el-table v-else :data="page.changes" stripe data-testid="holders-changes">
        <el-table-column :label="t('admin.dsHolders_change_when')" width="170">
          <template #default="{ row }">{{ getLocaleDateTimeString(row.at) }}</template>
        </el-table-column>
        <el-table-column :label="t('admin.dsHolders_change_holder')" min-width="180">
          <template #default="{ row }">{{ row.dataHolderName ? holderName(row.dataHolderName) : '–' }}</template>
        </el-table-column>
        <el-table-column :label="t('admin.dsHolders_change_what')" min-width="260">
          <template #default="{ row }">
            <span :data-testid="`change-${row.action}`">{{ t(`admin.dsHolders_action_${row.action}`) }}</span>
            <div v-if="row.peopleAdded?.length" class="muted small">
              {{ t('admin.dsHolders_peopleAdded', { names: peopleNames(row.peopleAdded) }) }}
            </div>
            <div v-if="row.peopleRemoved?.length" class="muted small">
              {{ t('admin.dsHolders_peopleRemoved', { names: peopleNames(row.peopleRemoved) }) }}
            </div>
          </template>
        </el-table-column>
        <el-table-column :label="t('admin.dsHolders_change_by')" min-width="160">
          <template #default="{ row }">{{ row.byName || '–' }}</template>
        </el-table-column>
      </el-table>
    </section>

    <el-dialog
      class="fdpg-input-frame"
      v-model="add.open"
      :title="t('admin.dsHolders_add')"
      width="640px"
      append-to-body
      data-testid="holders-add-dialog"
    >
      <el-input
        v-model="add.query"
        clearable
        :placeholder="t('admin.dsHolders_searchList')"
        :aria-label="t('admin.dsHolders_searchList')"
        data-testid="holders-add-search"
      />
      <div v-loading="add.loading" class="pick">
        <p v-if="!add.loading && !candidates.length" class="muted" data-testid="holders-add-none">
          {{ add.query.trim() ? t('admin.dsHolders_noMatch') : t('admin.dsHolders_allInSource') }}
        </p>
        <el-checkbox-group v-else v-model="add.ids" :aria-label="t('admin.dsHolders_toAdd')">
          <div v-for="candidate in candidates" :key="candidate._id">
            <el-checkbox :value="candidate._id" :data-testid="`holders-add-pick-${candidate._id}`">
              {{ holderName(candidate.name) }}
            </el-checkbox>
          </div>
        </el-checkbox-group>
      </div>
      <p class="muted small">{{ t('admin.dsHolders_missingOneHint') }}</p>
      <template #footer>
        <el-button @click="add.open = false">{{ t('general.cancel') }}</el-button>
        <el-button
          type="primary"
          :disabled="!add.ids.length"
          :loading="isSaving"
          data-testid="holders-add-confirm"
          @click="doAdd"
        >
          {{ t('admin.dsHolders_addCount', { count: add.ids.length }) }}
        </el-button>
      </template>
    </el-dialog>

    <el-dialog
      class="fdpg-input-frame"
      v-model="remove.open"
      :title="t('admin.dsHolders_removeTitle')"
      width="560px"
      append-to-body
      data-testid="holders-remove-dialog"
    >
      <template v-if="remove.holder">
        <p>{{ t('admin.dsHolders_removeIntro', { name: holderName(remove.holder.name), source: page?.shortName }) }}</p>
        <template v-if="remove.holder.people.length">
          <p class="muted">{{ t('admin.dsHolders_removePeopleHint') }}</p>
          <ul data-testid="holders-remove-people">
            <li v-for="person in remove.holder.people" :key="person.id">{{ personName(person) }}</li>
          </ul>
        </template>
        <p v-else class="muted">{{ t('admin.dsHolders_removeNobody') }}</p>
      </template>
      <template #footer>
        <el-button @click="remove.open = false">{{ t('general.cancel') }}</el-button>
        <el-button type="danger" :loading="isSaving" data-testid="holders-remove-confirm" @click="doRemove">
          {{ t('admin.dsHolders_remove') }}
        </el-button>
      </template>
    </el-dialog>

    <el-dialog
      class="fdpg-input-frame"
      v-model="people.open"
      :title="people.holder ? `${t('admin.dsHolders_assignPeople')}: ${holderName(people.holder.name)}` : ''"
      width="640px"
      append-to-body
      data-testid="holders-people-dialog"
    >
      <p class="muted">{{ t('admin.dsHolders_peopleIntro') }}</p>
      <el-input
        v-if="peopleChoices.length > 8"
        v-model="people.query"
        clearable
        :placeholder="t('admin.dsHolders_searchPeople')"
        :aria-label="t('admin.dsHolders_searchPeople')"
      />
      <div v-loading="people.loading" class="pick">
        <el-alert
          v-if="people.failed"
          type="warning"
          :closable="false"
          :title="t('admin.dsHolders_peopleUnavailable')"
          data-testid="holders-people-failed"
        />
        <p v-else-if="!people.loading && !peopleChoices.length" class="muted" data-testid="holders-people-none">
          {{ t('admin.dsHolders_peopleNone') }}
        </p>
        <el-checkbox-group v-else v-model="people.ids" :aria-label="t('admin.dsHolders_peopleOfHolder')">
          <div v-for="person in shownPeople" :key="person.id">
            <el-checkbox :value="person.id" :data-testid="`holders-people-pick-${person.id}`">
              {{ personName(person) }}
              <span v-if="person.email" class="muted small">{{ person.email }}</span>
              <el-tag v-if="!person.hasAccess" size="small" type="warning">{{
                t('admin.dsHolders_noLongerHasAccess')
              }}</el-tag>
              <span v-if="otherHolders(person.id).length" class="muted small block-line">
                {{ t('admin.dsHolders_alsoMappedTo', { names: otherHolders(person.id).join('; ') }) }}
              </span>
            </el-checkbox>
          </div>
        </el-checkbox-group>
      </div>
      <template #footer>
        <el-button @click="people.open = false">{{ t('general.cancel') }}</el-button>
        <el-button
          type="primary"
          :disabled="people.loading || people.failed"
          :loading="isSaving"
          data-testid="holders-people-save"
          @click="doPeople"
        >
          {{ t('general.save') }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import useNotifications from '@/composables/use-notifications'
import { DataSourceConfigService } from '@/services/data-source-config/data-source-config.service'
import { DataHolderSource } from '@/types/data-holder.types'
import type {
  IChangedPerson,
  IDataSourceHolder,
  IDataSourceHolders,
  IHolderCandidate,
  IHolderPerson,
  ILocalizedText,
} from '@/types/data-source-config.types'
import { httpStatus } from '@/utils/data-source-key.util'
import { getLocaleDateString, getLocaleDateTimeString } from '@/utils/date.util'
import { localizedText } from '@/utils/localized-text.util'
import { Delete } from '@element-plus/icons-vue'
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{ dataSourceKey: string }>()

const { t, locale } = useI18n()
const { showErrorMessage, showSuccessMessage } = useNotifications()
const service = new DataSourceConfigService()

const page = ref<IDataSourceHolders | null>(null)
const isLoading = ref(false)
const isSaving = ref(false)

const add = reactive({ open: false, loading: false, query: '', ids: [] as string[], all: [] as IHolderCandidate[] })
const remove = reactive({ open: false, holder: null as IDataSourceHolder | null })
const people = reactive({
  open: false,
  loading: false,
  failed: false,
  query: '',
  holder: null as IDataSourceHolder | null,
  ids: [] as string[],
  choices: [] as IHolderPerson[],
})

const holderName = (name: ILocalizedText) => localizedText(name, locale.value)

const personName = (person: Pick<IHolderPerson, 'firstName' | 'lastName' | 'username'>) =>
  [person.firstName, person.lastName].filter(Boolean).join(' ') || person.username

const peopleNames = (changed: IChangedPerson[]) => changed.map((person) => person.name || person.id).join(', ')

const originText = (holder: IDataSourceHolder) => {
  if (holder.source === DataHolderSource.HubContributor) {
    return [t('admin.holders_sourceHub'), holder.hubExternalIdentifier].filter(Boolean).join(' · ')
  }
  if (holder.source === DataHolderSource.Import) {
    return [t('admin.holders_sourceImport'), holder.importFileName].filter(Boolean).join(' · ')
  }
  return t('admin.holders_sourceManual')
}

const candidates = computed(() => {
  const query = add.query.trim().toLowerCase()
  return add.all.filter(
    (candidate) => !query || [candidate.name.en, candidate.name.de].join(' ').toLowerCase().includes(query),
  )
})

/** The accounts offered, plus anyone mapped earlier who lost the role or the key, so they can be unticked. */
const peopleChoices = computed(() => {
  const offered = new Set(people.choices.map((person) => person.id))
  const stale = (people.holder?.people ?? []).filter((person) => !offered.has(person.id))
  return [...people.choices, ...stale.map((person) => ({ ...person, hasAccess: false }))]
})

const shownPeople = computed(() => {
  const query = people.query.trim().toLowerCase()
  return peopleChoices.value.filter(
    (person) =>
      !query || [personName(person), person.email ?? '', person.username].join(' ').toLowerCase().includes(query),
  )
})

/** The other data holders of this data source a person is mapped to. */
const otherHolders = (personId: string) =>
  (page.value?.holders ?? [])
    .filter((holder) => holder._id !== people.holder?._id && holder.people.some((person) => person.id === personId))
    .map((holder) => holderName(holder.name))

const load = async () => {
  if (!props.dataSourceKey) {
    return
  }
  isLoading.value = true
  try {
    page.value = await service.getHolders(props.dataSourceKey)
  } catch (error) {
    console.warn(error)
    page.value = null
    showErrorMessage(t('general.errorFetchingData'))
  } finally {
    isLoading.value = false
  }
}

const openAdd = async () => {
  Object.assign(add, { open: true, loading: true, query: '', ids: [], all: [] })
  try {
    add.all = await service.getHolderCandidates(props.dataSourceKey)
  } catch (error) {
    console.warn(error)
    showErrorMessage(t('general.errorFetchingData'))
  } finally {
    add.loading = false
  }
}

const doAdd = async () => {
  if (!add.ids.length) {
    return
  }
  isSaving.value = true
  try {
    page.value = await service.addHolders(props.dataSourceKey, add.ids)
    showSuccessMessage(t('admin.dsHolders_added', { count: add.ids.length }))
    add.open = false
  } catch (error) {
    console.warn(error)
    showErrorMessage(t('admin.dsHolders_saveFailed'))
  } finally {
    isSaving.value = false
  }
}

const openRemove = (holder: IDataSourceHolder) => {
  if (holder.first) {
    return
  }
  Object.assign(remove, { open: true, holder })
}

const doRemove = async () => {
  const holder = remove.holder
  if (!holder) {
    return
  }
  isSaving.value = true
  try {
    page.value = await service.removeHolder(props.dataSourceKey, holder._id)
    showSuccessMessage(t('admin.dsHolders_removed', { name: holderName(holder.name) }))
    remove.open = false
  } catch (error) {
    console.warn(error)
    showErrorMessage(
      t(httpStatus(error) === 409 ? 'admin.dsHolders_firstCannotBeRemoved' : 'admin.dsHolders_saveFailed'),
    )
    await load()
  } finally {
    isSaving.value = false
  }
}

const openPeople = async (holder: IDataSourceHolder) => {
  Object.assign(people, {
    open: true,
    loading: true,
    failed: false,
    query: '',
    holder,
    ids: holder.people.map((person) => person.id),
    choices: [],
  })
  try {
    people.choices = await service.getHolderPeople(props.dataSourceKey)
  } catch (error) {
    console.warn(error)
    people.failed = true
  } finally {
    people.loading = false
  }
}

const doPeople = async () => {
  const holder = people.holder
  if (!holder) {
    return
  }
  const before = holder.people.map((person) => person.id).sort()
  const after = [...people.ids].sort()
  if (before.join('\n') === after.join('\n')) {
    people.open = false
    showSuccessMessage(t('admin.dsHolders_noChange'))
    return
  }
  isSaving.value = true
  try {
    page.value = await service.setHolderPeople(props.dataSourceKey, holder._id, people.ids)
    showSuccessMessage(t('admin.dsHolders_peopleSaved', { name: holderName(holder.name), count: people.ids.length }))
    people.open = false
  } catch (error) {
    console.warn(error)
    showErrorMessage(t(httpStatus(error) === 400 ? 'admin.dsHolders_peopleRefused' : 'admin.dsHolders_saveFailed'))
  } finally {
    isSaving.value = false
  }
}

watch(() => props.dataSourceKey, load, { immediate: true })
</script>

<style lang="scss" scoped>
@use '@/assets/sass/variable' as *;

.holder-manager {
  .header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16px;
  }

  .title {
    font-size: 32px;
    margin: 0;
  }

  .lead {
    margin: 4px 0 24px;
    color: $gray-900;
  }

  .block {
    margin-bottom: 16px;
  }

  .changes {
    margin-top: 32px;

    h3 {
      margin: 0 0 12px;
    }
  }
}

.muted {
  color: $gray-900;
}

.small {
  font-size: 13px;
}

.block-line {
  display: block;
}

.pick {
  margin-top: 12px;
  max-height: min(22rem, 55vh);
  min-height: 40px;
  overflow: auto;
}

/* A person's row holds a name, an email, a tag and an "Also mapped to" line: Element Plus's fixed 32px checkbox
   height made each row spill over the next, so the list looked like two rows (18 December 2026). */
.pick :deep(.el-checkbox) {
  height: auto;
  min-height: 32px;
  align-items: flex-start;
  padding: 4px 0;
  white-space: normal;
}

.pick :deep(.el-checkbox__input) {
  margin-top: 3px;
}
</style>
