<template>
  <div class="configured-question" :data-testid="`configured-question-${element.fieldId}`" :data-type="element.type">
    <div class="configured-question__head">
      <label class="configured-question__label" :for="inputId">
        {{ label }}
        <span v-if="element.required" class="configured-question__required" aria-hidden="true">*</span>
      </label>
      <!--
        FDPG-24: the "?" only when a help text exists. A native button, so click, tap, Enter and Space open it and
        screen readers announce it with its state; not a hover popover.
      -->
      <button
        v-if="help"
        type="button"
        class="configured-question__help-toggle"
        data-testid="configured-question-help-toggle"
        :aria-expanded="helpOpen"
        :aria-controls="helpId"
        :aria-label="t('proposal.configuredForm_help', { label })"
        @click="helpOpen = !helpOpen"
      >
        ?
      </button>
    </div>
    <div
      v-if="help"
      v-show="helpOpen"
      :id="helpId"
      class="configured-question__help"
      role="note"
      data-testid="configured-question-help"
    >
      {{ help }}
    </div>

    <el-input
      v-if="element.type === FormElementType.ShortText"
      :id="inputId"
      :model-value="textValue"
      :maxlength="textLimit"
      :disabled="readOnly"
      :aria-required="element.required"
      show-word-limit
      @update:model-value="setValue"
    />

    <el-input
      v-else-if="element.type === FormElementType.LongText"
      :id="inputId"
      :model-value="textValue"
      type="textarea"
      :autosize="{ minRows: 4, maxRows: 16 }"
      :maxlength="textLimit"
      :disabled="readOnly"
      :aria-required="element.required"
      show-word-limit
      @update:model-value="setValue"
    />

    <el-radio-group
      v-else-if="element.type === FormElementType.SingleChoice"
      :id="inputId"
      class="configured-question__choices"
      :model-value="textValue"
      :disabled="readOnly"
      :aria-label="label"
      @update:model-value="setValue"
    >
      <el-radio v-for="option in options" :key="option.optionId" :value="option.optionId">
        {{ optionLabel(option) }}
      </el-radio>
    </el-radio-group>

    <el-checkbox-group
      v-else-if="element.type === FormElementType.MultipleChoice"
      :id="inputId"
      class="configured-question__choices"
      :model-value="listValue"
      :disabled="readOnly"
      :aria-label="label"
      @update:model-value="setValue"
    >
      <el-checkbox v-for="option in options" :key="option.optionId" :value="option.optionId">
        {{ optionLabel(option) }}
      </el-checkbox>
    </el-checkbox-group>

    <el-select
      v-else-if="element.type === FormElementType.Dropdown"
      :id="inputId"
      :model-value="textValue || undefined"
      :disabled="readOnly"
      :aria-label="label"
      :placeholder="t('proposal.configuredForm_choose')"
      clearable
      @update:model-value="setValue"
    >
      <el-option
        v-for="option in options"
        :key="option.optionId"
        :value="option.optionId"
        :label="optionLabel(option)"
      />
    </el-select>

    <!-- NF-A17: by calendar and by keyboard (DD.MM.YYYY); stored as YYYY-MM-DD, which the API checks. -->
    <el-date-picker
      v-else-if="element.type === FormElementType.Date"
      :id="inputId"
      :model-value="textValue || undefined"
      type="date"
      format="DD.MM.YYYY"
      value-format="YYYY-MM-DD"
      :placeholder="datePlaceholder"
      :disabled="readOnly"
      :aria-label="label"
      @update:model-value="setValue"
    />

    <el-input
      v-if="showSpecify"
      class="configured-question__specify"
      data-testid="configured-question-specify"
      :model-value="typeof specify === 'string' ? specify : ''"
      :maxlength="SPECIFY_MAX_LENGTH"
      :disabled="readOnly"
      :aria-label="t('proposal.configuredForm_pleaseSpecify')"
      :placeholder="t('proposal.configuredForm_pleaseSpecify')"
      show-word-limit
      @update:model-value="(value: string) => emit('update:specify', value)"
    />

    <!-- FDPG-23: under the field; the example text stays visible while the researcher types; it is not an HTML placeholder. -->
    <div v-if="example" class="configured-question__example" data-testid="configured-question-example">
      <span class="configured-question__example-title">{{ t('proposal.configuredForm_example') }}</span>
      <p class="configured-question__example-text">{{ example }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * One of a configured data source's own questions, as the researcher fills it in (FDPG-10). The same
 * component shows it read-only in the preview (FDPG-17) and in review mode. The server checks every answer
 * again (NF-A18), so the limits here only help the researcher.
 */
import { FormElementType, type IFormElement, type IFormElementOption } from '@/types/form-definition.types'
import { isSpecifyChosen, SPECIFY_MAX_LENGTH, textLimitOf } from '@/utils/configured-form'
import { localizedText } from '@/utils/localized-text.util'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{
  element: IFormElement
  /** The answer: text, option id, list of option ids or `YYYY-MM-DD`. */
  modelValue?: unknown
  /** The text of the "Other, please specify" option. */
  specify?: unknown
  readOnly?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: unknown]
  'update:specify': [value: string | undefined]
}>()

const { t, locale } = useI18n()

const inputId = computed(() => `configured-question-input-${props.element.fieldId}`)
const label = computed(() => localizedText(props.element.label, locale.value))
/** FDPG-24: a text in one language only shows in both, as labels do; none in either: no "?". */
const help = computed(() => localizedText(props.element.help, locale.value))
const helpId = computed(() => `configured-question-help-${props.element.fieldId}`)
const helpOpen = ref(false)
const example = computed(() => localizedText(props.element.example, locale.value))
const options = computed(() => props.element.options ?? [])
/** The typing format (DD.MM.YYYY) in the letters of the screen language. */
const datePlaceholder = computed(() => (locale.value.startsWith('de') ? 'TT.MM.JJJJ' : 'DD.MM.YYYY'))
const textLimit = computed(() => textLimitOf(props.element))
const textValue = computed(() => (typeof props.modelValue === 'string' ? props.modelValue : ''))
const listValue = computed(() => (Array.isArray(props.modelValue) ? props.modelValue : []))
const showSpecify = computed(() => isSpecifyChosen(props.element, props.modelValue))

const optionLabel = (option: IFormElementOption) => localizedText(option.label, locale.value)

const setValue = (value: unknown) => {
  emit('update:modelValue', value)
  if (!isSpecifyChosen(props.element, value) && props.specify !== undefined) {
    // The text belongs to the option; it goes when the option is no longer chosen.
    emit('update:specify', undefined)
  }
}
</script>

<style lang="scss" scoped>
@use '@/assets/sass/variable' as *;

.configured-question {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 24px;

  &__head {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  &__label {
    font-weight: 600;
  }

  &__help-toggle {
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

  &__help {
    background: var(--el-fill-color-light);
    padding: 8px 12px;
    white-space: pre-wrap;
  }

  &__required {
    color: var(--el-color-danger);
    margin-left: 4px;
  }

  &__example {
    border-left: 4px solid var(--el-color-info-light-5);
    background: var(--el-fill-color-light);
    padding: 8px 12px;
  }

  &__example-title {
    font-size: 12px;
    text-transform: uppercase;
    color: var(--el-text-color-secondary);
  }

  &__example-text {
    margin: 4px 0 0;
    white-space: pre-wrap;
  }

  /* The portal removes Element Plus's frame from every one-line input (_override.scss); these need one. */
  :deep(.el-input__wrapper) {
    padding: 0 12px !important;
    box-shadow: 0 0 0 1px $gray-800 inset !important;
  }

  :deep(.el-input__wrapper.is-focus) {
    box-shadow: 0 0 0 1px var(--el-color-primary) inset !important;
  }

  &__choices {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
