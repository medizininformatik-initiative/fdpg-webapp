<template>
  <div
    class="variable-free-text"
    :class="{ 'is-missing': missing }"
    data-testid="variable-free-text"
    :data-method="method"
  >
    <div class="variable-free-text__head">
      <label class="variable-free-text__label" :for="inputId">
        {{ label }}
        <span v-if="required" class="variable-free-text__required" aria-hidden="true">*</span>
      </label>
      <!-- FDPG-61: Method A and B's info text behind a "?", as the data source's own questions show theirs (FDPG-24). -->
      <button
        v-if="info"
        type="button"
        class="variable-free-text__info-toggle"
        data-testid="variable-free-text-info-toggle"
        :aria-expanded="infoOpen"
        :aria-controls="infoId"
        :aria-label="t('proposal.configuredForm_help', { label })"
        @click="infoOpen = !infoOpen"
      >
        ?
      </button>
    </div>
    <div
      v-if="info"
      v-show="infoOpen"
      :id="infoId"
      class="variable-free-text__info"
      role="note"
      data-testid="variable-free-text-info"
    >
      {{ info }}
    </div>

    <!-- The description the data source wrote stands above the box, as a hint, not as a placeholder. -->
    <p v-if="description" class="variable-free-text__description" data-testid="variable-free-text-description">
      {{ description }}
    </p>

    <el-input
      :id="inputId"
      :model-value="modelValue ?? ''"
      type="textarea"
      :autosize="{ minRows: 4, maxRows: 16 }"
      :maxlength="maxLength"
      :disabled="disabled"
      :aria-required="required"
      :aria-describedby="missing ? errorId : undefined"
      show-word-limit
      data-testid="variable-free-text-input"
      @update:model-value="(value: string) => emit('update:modelValue', value)"
    />

    <!-- FDPG-7: the required text is still empty after "Next Step" or page 9's check. -->
    <p v-if="missing" :id="errorId" class="variable-free-text__error" data-testid="variable-free-text-error">
      {{ t('proposal.answerProblem_ANSWER_REQUIRED') }}
    </p>
  </div>
</template>

<script setup lang="ts">
/**
 * The one free-text field of page 3. The researcher fills it in on page 3; the preview and the data source's
 * own "What researchers see on page 3" pane show the same field without taking an answer.
 *
 * With Method C the data source's description is the field's hint and an answer is always required. With
 * Method A and B the field asks "Anything else about the data you need?" unless the data source gave it
 * another label, may carry an info text behind a "?" (FDPG-61), and the form version says whether it has to be
 * answered.
 */
import { VariableMethod } from '@/types/data-source-config.types'
import { FormElementType, type IVariablesSettings } from '@/types/form-definition.types'
import { DEFAULT_TEXT_LIMITS } from '@/utils/configured-form'
import { localizedText } from '@/utils/localized-text.util'
import { freeTextInputId, freeTextLabel, isFreeTextRequired } from '@/utils/variable-free-text'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const props = withDefaults(
  defineProps<{
    /** The data source's variable method; it decides the label, the hint and whether an answer is required. */
    method?: VariableMethod
    /** The page-3 settings of the form version, draft or released. */
    settings?: IVariablesSettings
    modelValue?: string
    /** Review mode, the preview, and the data source's own pane: the box is shown but takes nothing. */
    disabled?: boolean
    /** Tells two fields apart when a page shows more than one. */
    idSuffix?: string
    /** Marks a required text without an answer in red (FDPG-7). */
    showMissing?: boolean
  }>(),
  { disabled: false },
)

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const { t, locale } = useI18n()

/** The field follows the rules of a long-text question, so it takes as many characters as one. */
const maxLength = DEFAULT_TEXT_LIMITS[FormElementType.LongText]

const isMethodC = computed(() => props.method === VariableMethod.C)

const inputId = computed(() => freeTextInputId(props.idSuffix))
const errorId = computed(() => `${inputId.value}-error`)

const required = computed(() => isFreeTextRequired(props.method, props.settings))

const missing = computed(
  () => Boolean(props.showMissing) && !props.disabled && required.value && !props.modelValue?.trim(),
)

const description = computed(() =>
  isMethodC.value ? localizedText(props.settings?.methodCDescription, locale.value) : '',
)

const label = computed(() => freeTextLabel(props.method, props.settings, locale.value, t))

const infoId = computed(() => `${inputId.value}-info`)
const infoOpen = ref(false)
const info = computed(() => (isMethodC.value ? '' : localizedText(props.settings?.freeTextInfo, locale.value)))
</script>

<style lang="scss" scoped>
@use '@/assets/sass/variable' as *;

.variable-free-text {
  margin-top: 24px;

  &__head {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 4px;
  }

  &__label {
    display: block;
    font-weight: 600;
  }

  &__info-toggle {
    width: 24px;
    height: 24px;
    padding: 0;
    border-radius: 50%;
    border: 1px solid var(--el-color-primary);
    background: var(--el-bg-color);
    color: var(--el-color-primary);
    font-weight: 700;
    line-height: 1;
    cursor: pointer;

    &[aria-expanded='true'] {
      background: var(--el-color-primary);
      color: var(--el-color-white);
    }

    &:focus-visible {
      outline: 2px solid var(--el-color-primary);
      outline-offset: 2px;
    }
  }

  &__info {
    background: var(--el-fill-color-light);
    padding: 8px 12px;
    margin-bottom: 8px;
    white-space: pre-wrap;
  }

  &__required {
    color: var(--el-color-danger);
  }

  &__description {
    margin: 0 0 8px;
    color: var(--el-text-color-secondary);
    white-space: pre-line;
  }

  &__error {
    margin: 8px 0 16px;
    font-size: 14px;
    color: $error;
  }

  &.is-missing &__label {
    color: $error;
  }

  &.is-missing :deep(.el-textarea__inner) {
    box-shadow: 0 0 0 1px $error inset;
  }
}
</style>
