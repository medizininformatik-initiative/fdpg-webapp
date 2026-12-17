<template>
  <div v-if="isVisible" class="section project-components" data-testId="project-components">
    <div class="project-components-title-row">
      <h2 class="section-title">{{ t('proposal.projectComponents') }}</h2>
      <el-button
        v-if="canEdit && !isEditing"
        text
        type="primary"
        :icon="Edit"
        :aria-label="t('proposal.projectComponentsEdit')"
        data-testId="button__project-components__edit"
        @click="startEditing"
      />
    </div>

    <template v-if="!isEditing">
      <ul v-if="components.length > 0" class="project-components-list">
        <li
          v-for="(component, index) in components"
          :key="component._id ?? index"
          :data-testId="'project-component__' + index"
        >
          <template v-if="component.crossedOut">
            <s>{{ component.name }}</s>
            <span class="visually-hidden"> ({{ t('proposal.projectComponentsCrossedOutLabel') }})</span>
          </template>
          <template v-else>{{ component.name }}</template>
        </li>
      </ul>
      <p v-else data-testId="project-components__empty">{{ t('proposal.projectComponentsEmpty') }}</p>
    </template>

    <div v-else class="project-components-editor" data-testId="project-components__editor">
      <p class="project-components-info">{{ t('proposal.projectComponentsEditInfo') }}</p>

      <div v-for="(row, index) in rows" :key="row.key" class="project-components-row">
        <div class="project-components-row-input" :class="{ 'is-crossed-out': row.crossedOut }">
          <FdpgInput
            v-model="row.name"
            :maxlength="PROJECT_COMPONENT_NAME_MAX_LENGTH"
            placeholder="proposal.projectComponentsNamePlaceholder"
            :aria-label="t('proposal.projectComponentsNamePlaceholder')"
            :data-testId="'input__project-component__' + index"
          />
          <div
            v-if="rowErrors[row.key]"
            class="project-components-error"
            :data-testId="'error__project-component__' + index"
          >
            {{ t(rowErrors[row.key]) }}
          </div>
        </div>
        <div class="project-components-row-actions">
          <el-button
            v-if="canCrossOut(row)"
            text
            type="primary"
            :data-testId="'button__project-component__' + (row.crossedOut ? 'restore' : 'cross-out') + '__' + index"
            @click="row.crossedOut = !row.crossedOut"
          >
            {{ t(row.crossedOut ? 'proposal.projectComponentsRestore' : 'proposal.projectComponentsCrossOut') }}
          </el-button>
          <el-button
            v-if="!isTicked(row)"
            text
            type="danger"
            :icon="Delete"
            :data-testId="'button__project-component__remove__' + index"
            @click="removeRow(index)"
          >
            {{ t('proposal.projectComponentsRemove') }}
          </el-button>
        </div>
      </div>

      <div v-if="listError" class="project-components-error" data-testId="error__project-components">
        {{ t(listError) }}
      </div>

      <div class="project-components-editor-actions">
        <el-button
          :disabled="rows.length >= PROJECT_COMPONENTS_MAX_COUNT"
          data-testId="button__project-components__add"
          @click="addRow"
        >
          {{ t('proposal.projectComponentsAdd') }}
        </el-button>
        <div>
          <el-button data-testId="button__project-components__cancel" @click="stopEditing">
            {{ t('general.cancel') }}
          </el-button>
          <el-button type="primary" :loading="isSaving" data-testId="button__project-components__save" @click="save">
            {{ t('general.save') }}
          </el-button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import axios from 'axios'
import { Delete, Edit } from '@element-plus/icons-vue'
import FdpgInput from '@/components/FdpgInput.vue'
import useNotifications from '@/composables/use-notifications'
import { useAuthStore } from '@/stores/auth/auth.store'
import { useProposalStore } from '@/stores/proposal/proposal.store'
import { BadRequestError } from '@/types/bad-request-error.enum'
import { ProposalStatus, type IProjectComponent } from '@/types/proposal.types'

// Same limits as the API (fdpg-api project-components.util.ts)
const PROJECT_COMPONENTS_MAX_COUNT = 30
const PROJECT_COMPONENT_NAME_MAX_LENGTH = 200
const EDIT_STATUSES = [ProposalStatus.LocationCheck, ProposalStatus.Contracting]

interface IEditRow {
  key: number
  _id?: string
  name: string
  crossedOut: boolean
}

const { t } = useI18n()
const proposalStore = useProposalStore()
const authStore = useAuthStore()
const { showErrorMessage, showSuccessMessage } = useNotifications()

const components = computed<IProjectComponent[]>(() => proposalStore.currentProposal?.projectComponents ?? [])
const canEdit = computed(
  () =>
    authStore.hasFdpgLevelPermissions() &&
    EDIT_STATUSES.includes(proposalStore.currentProposal?.status as ProposalStatus) &&
    !proposalStore.currentProposal?.isLocked,
)
const isVisible = computed(() => components.value.length > 0 || canEdit.value)

// Ids that any location ticked. FDPG receives every location's answer; the ids are not shown to FDPG.
const tickedIds = computed(
  () =>
    new Set(
      [
        ...(proposalStore.currentProposal?.conditionalApprovals ?? []),
        ...(proposalStore.currentProposal?.uacApprovals ?? []),
      ].flatMap((answer) => answer.projectComponentIds ?? []),
    ),
)
const storedCrossedOutIds = computed(
  () => new Set(components.value.filter((component) => component.crossedOut).map((component) => component._id)),
)

const isEditing = ref(false)
const isSaving = ref(false)
const rows = ref<IEditRow[]>([])
const rowErrors = ref<Record<number, string>>({})
const listError = ref<string | undefined>()
let nextRowKey = 0

// The API rules: an entry a location ticked cannot be removed, only crossed out and restored.
// An entry that is crossed out already may stay crossed out after its ticks are gone.
const isTicked = (row: IEditRow) => !!row._id && tickedIds.value.has(row._id)
const canCrossOut = (row: IEditRow) => isTicked(row) || (!!row._id && storedCrossedOutIds.value.has(row._id))

const clearErrors = () => {
  rowErrors.value = {}
  listError.value = undefined
}

const startEditing = () => {
  rows.value = components.value.map((component) => ({
    key: nextRowKey++,
    _id: component._id,
    name: component.name,
    crossedOut: component.crossedOut,
  }))
  clearErrors()
  isEditing.value = true
}

const stopEditing = () => {
  isEditing.value = false
  rows.value = []
  clearErrors()
}

const addRow = () => {
  if (rows.value.length < PROJECT_COMPONENTS_MAX_COUNT) {
    rows.value.push({ key: nextRowKey++, name: '', crossedOut: false })
  }
}

const removeRow = (index: number) => {
  rows.value.splice(index, 1)
}

const validate = (): boolean => {
  clearErrors()
  const seenNames = new Set<string>()
  rows.value.forEach((row) => {
    const name = row.name.trim().toLowerCase()
    if (!name) {
      rowErrors.value[row.key] = 'proposal.projectComponentsNameRequired'
    } else if (seenNames.has(name)) {
      rowErrors.value[row.key] = 'proposal.projectComponentsNameDuplicate'
    }
    seenNames.add(name)
  })

  if (rows.value.length > PROJECT_COMPONENTS_MAX_COUNT) {
    listError.value = 'proposal.projectComponentsMaxCount'
  } else if (!rows.value.some((row) => !row.crossedOut)) {
    listError.value = 'proposal.projectComponentsOneActiveRequired'
  }

  return Object.keys(rowErrors.value).length === 0 && !listError.value
}

const hasErrorCode = (error: unknown, code: BadRequestError): boolean =>
  axios.isAxiosError(error) &&
  (error.response?.data?.errors ?? []).some((apiError: { code?: string }) => apiError.code === code)

const save = async () => {
  const proposalId = proposalStore.currentProposal?._id
  if (!proposalId || !validate()) {
    return
  }

  isSaving.value = true
  try {
    await proposalStore.updateProjectComponents(
      proposalId,
      rows.value.map((row) => ({
        ...(row._id ? { _id: row._id } : {}),
        name: row.name.trim(),
        crossedOut: row.crossedOut,
      })),
    )
    showSuccessMessage()
    stopEditing()
  } catch (error) {
    if (hasErrorCode(error, BadRequestError.ProjectComponentsInvalid)) {
      showErrorMessage(t('proposal.projectComponentsChangedMeanwhile'))
      stopEditing()
      await proposalStore.setCurrentProposal(proposalId)
    } else {
      showErrorMessage(t('general.failedToUpdateData'))
    }
  } finally {
    isSaving.value = false
  }
}

// Close the editor when the project leaves the editable state, for example after a reload.
watch(canEdit, (isEditable) => {
  if (!isEditable) {
    stopEditing()
  }
})
</script>

<style lang="scss" scoped>
@use '@/assets/sass/variable' as *;

.project-components-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.project-components-list {
  margin: 0;
  padding-left: 20px;
  line-height: 24px;
}

.project-components-editor {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.project-components-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;

  .project-components-row-input {
    flex: 1;

    &.is-crossed-out :deep(input) {
      text-decoration: line-through;
    }
  }

  .project-components-row-actions {
    display: flex;
    align-items: center;
    min-height: 40px;
  }
}

.project-components-error {
  color: $error;
  font-size: 14px;
}

.project-components-editor-actions {
  display: flex;
  justify-content: space-between;
  margin-top: 10px;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
</style>
