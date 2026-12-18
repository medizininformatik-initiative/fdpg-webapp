<template>
  <section
    v-if="fields.length > 0"
    class="form-editor-basic"
    :aria-label="t('admin.formEditor_basicFields')"
    data-testid="form-editor-basic-fields"
  >
    <h3 class="form-editor-basic__title">{{ t('admin.formEditor_basicFields') }}</h3>
    <p class="form-editor-basic__lead">{{ t('admin.formEditor_basicFieldsLead') }}</p>
    <ul class="form-editor-basic__rows">
      <li
        v-for="field in fields"
        :key="field.key"
        class="form-editor-basic__row"
        :class="{ 'is-off': !rowOf(field.key).enabled }"
        :data-testid="`form-editor-basic-${field.key}`"
      >
        <el-switch
          :model-value="rowOf(field.key).enabled"
          :disabled="readOnly || field.switch === BasicFieldSwitch.AlwaysOn || parentOff(field)"
          :aria-label="t('admin.formEditor_basicFieldOn', { field: nameOf(field.key) })"
          :data-testid="`form-editor-basic-switch-${field.key}`"
          @update:model-value="(on: string | number | boolean) => setRow(field.key, { enabled: !!on })"
        />
        <div class="form-editor-basic__name">
          <span>{{ nameOf(field.key) }}</span>
          <small v-if="field.switch === BasicFieldSwitch.AlwaysOn">{{ t('admin.formEditor_alwaysAsked') }}</small>
          <small v-else-if="field.switch === BasicFieldSwitch.WithParent">
            {{ t('admin.formEditor_withParent', { field: nameOf(field.parent ?? '') }) }}
          </small>
          <small v-else-if="field.required === BasicFieldRequired.Never">
            {{ t('admin.formEditor_neverRequired') }}
          </small>
          <small
            v-if="field.researcherPage !== undefined && field.researcherPage !== field.page"
            :data-testid="`form-editor-basic-filled-on-${field.key}`"
          >
            {{ t('admin.basicField_filledOnPage', { page: field.researcherPage }) }}
          </small>
        </div>
        <el-checkbox
          v-if="field.required !== BasicFieldRequired.Never"
          :model-value="rowOf(field.key).required"
          :disabled="readOnly || field.required === BasicFieldRequired.Always || !rowOf(field.key).enabled"
          :data-testid="`form-editor-basic-required-${field.key}`"
          @update:model-value="(required: string | number | boolean) => setRow(field.key, { required: !!required })"
        >
          {{ t('admin.formEditor_required') }}
        </el-checkbox>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
/**
 * "Basic fields on this page" (FDPG-13, FDPG-7): one row per basic field of the page, with its switch and
 * "Required" as the catalogue allows. The texts are the shared labels researchers see; the data source only
 * switches. A basic field the form asks as a question ("Type of use", FDPG-7) is shown with the questions, not here.
 */
import {
  BasicFieldRequired,
  BasicFieldSwitch,
  type IBasicField,
  type IBasicFieldSetting,
} from '@/types/form-definition.types'
import { basicFieldNameKey } from '@/utils/configured-form'
import { normalizeBasicRows } from '@/utils/form-editor.util'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const props = withDefaults(
  defineProps<{
    catalogue: IBasicField[]
    rows: IBasicFieldSetting[]
    page: number
    readOnly?: boolean
    /** Keys of the basic fields the form asks as questions (`basicFieldsAsQuestions`). */
    asQuestions?: Set<string>
  }>(),
  { readOnly: false, asQuestions: () => new Set<string>() },
)
const emit = defineEmits<{ 'update:rows': [rows: IBasicFieldSetting[]] }>()

const { t } = useI18n()

const fields = computed(() =>
  props.catalogue.filter((field) => field.page === props.page && !props.asQuestions.has(field.key)),
)
const rowsByKey = computed(() => new Map(props.rows.map((row) => [row.key, row])))
const rowOf = (key: string): IBasicFieldSetting => rowsByKey.value.get(key) ?? { key, enabled: false, required: false }
const parentOff = (field: IBasicField) => !!field.parent && !rowOf(field.parent).enabled

/** The labels researchers see, as in the preview and Admin's field list (review N5). */
const nameOf = (key: string) => t(basicFieldNameKey(key))

const setRow = (key: string, change: Partial<IBasicFieldSetting>) => {
  const changed = props.rows.map((row) => (row.key === key ? { ...row, ...change } : row))
  // The catalogue's rules: a field switched off is not required, and a field that depends on it goes off too.
  emit('update:rows', normalizeBasicRows(props.catalogue, changed))
}
</script>

<style lang="scss" scoped>
.form-editor-basic {
  margin-bottom: 24px;

  &__title {
    font-size: 16px;
    margin: 0 0 4px;
  }

  &__lead {
    margin: 0 0 8px;
    color: var(--el-text-color-secondary);
    max-width: 75ch;
  }

  &__rows {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  &__row {
    display: grid;
    grid-template-columns: auto 1fr auto;
    gap: 12px;
    align-items: center;
    min-height: 44px;
    border-bottom: 1px solid var(--el-border-color-lighter);

    &.is-off .form-editor-basic__name > span {
      color: var(--el-text-color-placeholder);
    }
  }

  &__name {
    display: flex;
    flex-direction: column;

    small {
      color: var(--el-text-color-secondary);
    }
  }
}
</style>
