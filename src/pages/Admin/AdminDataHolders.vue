<template>
  <!-- F1: FDPG's one shared list of data holders, kept by Admin (prototype #/admin/holders). -->
  <div class="admin-data-holders" data-testid="admin-data-holders">
    <div class="header">
      <h2 class="title">{{ t('sidebar.dataHolders') }}</h2>
      <el-button type="primary" data-testid="holders-add" @click="openAdd">
        {{ t('admin.holders_add') }}
      </el-button>
    </div>
    <p class="lead">{{ t('admin.holders_lead') }}</p>

    <el-table
      :data="dataHolders"
      row-key="_id"
      stripe
      v-loading="isLoading"
      :empty-text="t('admin.holders_empty')"
      data-testid="holders-table"
    >
      <el-table-column :label="t('admin.holders_nameEn')" min-width="200">
        <template #default="{ row }">{{ row.name.en || '–' }}</template>
      </el-table-column>
      <el-table-column :label="t('admin.holders_nameDe')" min-width="200">
        <template #default="{ row }">{{ row.name.de || '–' }}</template>
      </el-table-column>
      <el-table-column :label="t('admin.holders_note')" min-width="160">
        <template #default="{ row }">{{ row.note || '' }}</template>
      </el-table-column>
      <el-table-column :label="t('admin.holders_source')" min-width="200">
        <template #default="{ row }">
          <span v-if="row.source === DataHolderSource.HubContributor">
            {{ t('admin.holders_sourceHub') }}
            <div class="muted small">{{ row.hubExternalIdentifier }} · {{ getLocaleDateString(row.createdAt) }}</div>
          </span>
          <span v-else-if="row.source === DataHolderSource.Import">{{ t('admin.holders_sourceImport') }}</span>
          <span v-else>{{ t('admin.holders_sourceManual') }}</span>
        </template>
      </el-table-column>
      <el-table-column :label="t('admin.holders_usedBy')" min-width="220">
        <template #default="{ row }">
          <div v-if="isInUse(row)" :data-testid="`used-by-${row._id}`">
            <router-link
              v-for="key in row.usedBy.dataSourceKeys"
              :key="key"
              class="used-by"
              :to="{ name: RouteName.AdminRegistryDetail, params: { key } }"
            >
              {{ key }}
            </router-link>
            <span v-for="record in row.usedBy.hubRecords" :key="record" class="used-by muted">
              {{ t('admin.holders_waitingRecord', { record }) }}
            </span>
          </div>
          <span v-else class="muted">{{ t('admin.holders_notUsed') }}</span>
        </template>
      </el-table-column>
      <el-table-column fixed="right" :label="t('general.operations')" width="110">
        <template #default="{ row }">
          <el-tooltip :content="t('admin.holders_inUseCannotRemove')" :disabled="!isInUse(row)" placement="left">
            <span>
              <el-button
                link
                type="danger"
                :icon="Delete"
                :disabled="isInUse(row)"
                :aria-label="t('admin.holders_remove')"
                :data-testid="`remove-holder-${row._id}`"
                @click="remove(row)"
              />
            </span>
          </el-tooltip>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="isAddOpen" :title="t('admin.holders_add')" width="560px" append-to-body>
      <el-form label-position="top" @submit.prevent="add">
        <el-form-item :label="t('admin.holders_nameEn')">
          <el-input v-model="newHolder.en" maxlength="300" data-testid="holder-name-en" />
        </el-form-item>
        <el-form-item :label="t('admin.holders_nameDe')">
          <el-input v-model="newHolder.de" maxlength="300" data-testid="holder-name-de" />
        </el-form-item>
        <el-form-item :label="t('admin.holders_note')">
          <el-input v-model="newHolder.note" type="textarea" maxlength="2000" :rows="2" />
        </el-form-item>
        <p class="muted small">{{ t('admin.holders_oneNameEnough') }}</p>
      </el-form>
      <template #footer>
        <el-button @click="isAddOpen = false">{{ t('general.cancel') }}</el-button>
        <el-button type="primary" :disabled="!canAdd" :loading="isSaving" data-testid="holder-save" @click="add">
          {{ t('general.save') }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import useNotifications from '@/composables/use-notifications'
import { DataHolderService } from '@/services/data-holder/data-holder.service'
import { DataHolderSource, type IDataHolder } from '@/types/data-holder.types'
import { RouteName } from '@/types/route-name.enum'
import { httpStatus } from '@/utils/data-source-key.util'
import { getLocaleDateString } from '@/utils/date.util'
import { localizedText } from '@/utils/localized-text.util'
import { Delete } from '@element-plus/icons-vue'
import { ElMessageBox } from 'element-plus'
import { computed, onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const { t, locale } = useI18n()
const { showErrorMessage, showSuccessMessage } = useNotifications()
const service = new DataHolderService()

const dataHolders = ref<IDataHolder[]>([])
const isLoading = ref(false)
const isAddOpen = ref(false)
const isSaving = ref(false)
const newHolder = reactive({ en: '', de: '', note: '' })

const canAdd = computed(() => !!newHolder.en.trim() || !!newHolder.de.trim())

const isInUse = (holder: IDataHolder): boolean =>
  !!holder.usedBy && (holder.usedBy.dataSourceKeys.length > 0 || holder.usedBy.hubRecords.length > 0)

const load = async () => {
  isLoading.value = true
  try {
    dataHolders.value = await service.getAll()
  } catch (error) {
    console.warn(error)
    showErrorMessage(t('general.errorFetchingData'))
  } finally {
    isLoading.value = false
  }
}

const openAdd = () => {
  Object.assign(newHolder, { en: '', de: '', note: '' })
  isAddOpen.value = true
}

const add = async () => {
  if (!canAdd.value) {
    return
  }
  isSaving.value = true
  try {
    await service.create({
      name: { en: newHolder.en.trim() || undefined, de: newHolder.de.trim() || undefined },
      note: newHolder.note.trim() || undefined,
    })
    isAddOpen.value = false
    showSuccessMessage(t('admin.holders_added'))
    await load()
  } catch (error) {
    console.warn(error)
    showErrorMessage(t(httpStatus(error) === 409 ? 'admin.holders_alreadyInList' : 'admin.holders_saveFailed'))
  } finally {
    isSaving.value = false
  }
}

const remove = async (holder: IDataHolder) => {
  try {
    await ElMessageBox.confirm(
      t('admin.holders_removeConfirm', { name: localizedText(holder.name, locale.value) }),
      t('admin.holders_remove'),
      { type: 'warning', confirmButtonText: t('admin.holders_remove'), cancelButtonText: t('general.cancel') },
    )
  } catch {
    return
  }
  try {
    await service.remove(holder._id)
    showSuccessMessage(t('admin.holders_removed'))
  } catch (error) {
    console.warn(error)
    showErrorMessage(t(httpStatus(error) === 409 ? 'admin.holders_inUseCannotRemove' : 'admin.holders_removeFailed'))
  }
  await load()
}

onMounted(load)
</script>

<style lang="scss" scoped>
@use '@/assets/sass/variable' as *;

.admin-data-holders {
  .header {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .title {
    font-size: 32px;
    margin: 0;
  }

  .lead {
    margin: 4px 0 24px;
    color: $gray-900;
  }

  .muted {
    color: $gray-900;
  }

  .small {
    font-size: 13px;
  }

  .used-by {
    display: inline-block;
    margin-right: 8px;
  }
}
</style>
