<template>
  <div
    :id="questionAnchorId(element.fieldId ?? '')"
    class="configured-question"
    :class="[{ 'is-missing': missing, 'is-specify-missing': specifyMissing }, widthClass]"
    :data-testid="`configured-question-${element.fieldId}`"
    :data-type="element.type"
  >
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

    <!-- FDPG-10: a format sets the keyboard on phones; the check itself runs at hand-in, here and on the server. -->
    <el-input
      v-if="element.type === FormElementType.ShortText"
      :id="inputId"
      :model-value="textValue"
      :maxlength="textLimit"
      :disabled="readOnly"
      :inputmode="inputMode"
      :aria-describedby="missing ? errorId : undefined"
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
      :aria-describedby="missing ? errorId : undefined"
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
      :aria-describedby="missing ? errorId : undefined"
      :aria-label="label"
      @update:model-value="setValue"
    >
      <template v-for="option in options" :key="option.optionId">
        <span class="configured-question__option">
          <el-radio :value="option.optionId">
            {{ optionLabel(option) }}
          </el-radio>
          <button
            v-if="optionHelp(option)"
            type="button"
            class="configured-question__help-toggle"
            :data-testid="`configured-question-option-help-toggle-${option.optionId}`"
            :aria-expanded="isOptionHelpOpen(option)"
            :aria-controls="optionHelpId(option)"
            :aria-label="t('proposal.configuredForm_help', { label: optionLabel(option) })"
            @click="toggleOptionHelp(option)"
          >
            ?
          </button>
        </span>
        <div
          v-if="optionHelp(option)"
          v-show="isOptionHelpOpen(option)"
          :id="optionHelpId(option)"
          class="configured-question__help"
          role="note"
          :data-testid="`configured-question-option-help-${option.optionId}`"
        >
          {{ optionHelp(option) }}
        </div>
      </template>
    </el-radio-group>

    <el-checkbox-group
      v-else-if="element.type === FormElementType.MultipleChoice"
      :id="inputId"
      class="configured-question__choices"
      :model-value="listValue"
      :disabled="readOnly"
      :aria-describedby="missing ? errorId : undefined"
      :aria-label="label"
      @update:model-value="setValue"
    >
      <!-- FDPG-7: an option of "Type of use" may carry an info text, behind the same "?" as the question's own. -->
      <template v-for="option in options" :key="option.optionId">
        <span class="configured-question__option">
          <el-checkbox :value="option.optionId">
            {{ optionLabel(option) }}
          </el-checkbox>
          <button
            v-if="optionHelp(option)"
            type="button"
            class="configured-question__help-toggle"
            :data-testid="`configured-question-option-help-toggle-${option.optionId}`"
            :aria-expanded="isOptionHelpOpen(option)"
            :aria-controls="optionHelpId(option)"
            :aria-label="t('proposal.configuredForm_help', { label: optionLabel(option) })"
            @click="toggleOptionHelp(option)"
          >
            ?
          </button>
        </span>
        <div
          v-if="optionHelp(option)"
          v-show="isOptionHelpOpen(option)"
          :id="optionHelpId(option)"
          class="configured-question__help"
          role="note"
          :data-testid="`configured-question-option-help-${option.optionId}`"
        >
          {{ optionHelp(option) }}
        </div>
      </template>
    </el-checkbox-group>

    <el-select
      v-else-if="element.type === FormElementType.Dropdown"
      :id="inputId"
      :model-value="textValue || undefined"
      :disabled="readOnly"
      :aria-describedby="missing ? errorId : undefined"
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
      :aria-describedby="missing ? errorId : undefined"
      :aria-label="label"
      @update:model-value="setValue"
    />

    <!--
      FDPG-10: a list with suggestions. Researchers pick suggestions or type their own entries (Enter adds one); the
      answer is the list of texts, as the API stores it.
    -->
    <el-select
      v-else-if="element.type === FormElementType.SuggestList"
      :id="inputId"
      :model-value="listValue"
      multiple
      filterable
      allow-create
      default-first-option
      :reserve-keyword="false"
      :multiple-limit="SUGGEST_LIST_MAX_ENTRIES"
      :disabled="readOnly"
      :aria-describedby="missing ? errorId : undefined"
      :aria-label="label"
      :placeholder="t('proposal.configuredForm_suggestListPlaceholder')"
      data-testid="configured-question-suggest-list"
      @update:model-value="setEntries"
    >
      <el-option v-for="suggestion in suggestions" :key="suggestion" :value="suggestion" :label="suggestion" />
    </el-select>

    <!-- FDPG-10: a date range; the calendar keeps "to" from coming before "from". Stored as { from, to }. -->
    <el-date-picker
      v-else-if="element.type === FormElementType.DateRange"
      :id="[inputId, `${inputId}-to`]"
      :model-value="rangeValue"
      type="daterange"
      format="DD.MM.YYYY"
      value-format="YYYY-MM-DD"
      :start-placeholder="t('proposal.configuredForm_rangeFrom')"
      :end-placeholder="t('proposal.configuredForm_rangeTo')"
      :range-separator="t('proposal.configuredForm_rangeSeparator')"
      :disabled="readOnly"
      :aria-describedby="missing ? errorId : undefined"
      :aria-label="label"
      data-testid="configured-question-date-range"
      @update:model-value="setRange"
    />

    <el-input
      v-if="showSpecify"
      class="configured-question__specify"
      data-testid="configured-question-specify"
      :model-value="typeof specify === 'string' ? specify : ''"
      :maxlength="SPECIFY_MAX_LENGTH"
      :disabled="readOnly"
      :aria-label="t('proposal.configuredForm_pleaseSpecify')"
      :aria-describedby="specifyMissing ? errorId : undefined"
      aria-required="true"
      :placeholder="t('proposal.configuredForm_pleaseSpecify')"
      show-word-limit
      @update:model-value="(value: string) => emit('update:specify', value)"
    />

    <!--
      FDPG-7: the required question, or the text of its "Other, please specify", is still empty after "Next Step",
      page 9's check, or clearing it.
    -->
    <p v-if="missing" :id="errorId" class="configured-question__error" data-testid="configured-question-error">
      {{ errorText }}
    </p>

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
import {
  ElementWidth,
  FormElementType,
  type IFormElement,
  type IFormElementOption,
  ShortTextFormat,
} from '@/types/form-definition.types'
import {
  dateRangeOf,
  isSpecifyChosen,
  questionAnchorId,
  SPECIFY_MAX_LENGTH,
  SUGGEST_LIST_MAX_ENTRIES,
  SUGGESTION_MAX_LENGTH,
  textLimitOf,
} from '@/utils/configured-form'
import { localizedText } from '@/utils/localized-text.util'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{
  element: IFormElement
  /** The answer: text, option id, list of option ids, `YYYY-MM-DD`, list of texts or `{ from, to }`. */
  modelValue?: unknown
  /** The text of the "Other, please specify" option. */
  specify?: unknown
  readOnly?: boolean
  /** The answer, or the text of its "Other, please specify", is missing and the researcher should see it now (FDPG-7). */
  missing?: boolean
  /**
   * Why it is shown as missing (FDPG-10), the text-key suffix of `proposal.answerProblem_`: `ANSWER_REQUIRED` (the
   * default), `ANSWER_RANGE_ORDER` or `ANSWER_INVALID_FORMAT`.
   */
  problem?: string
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
const errorId = computed(() => `configured-question-error-${props.element.fieldId}`)
const example = computed(() => localizedText(props.element.example, locale.value))
const options = computed(() => props.element.options ?? [])
/** The typing format (DD.MM.YYYY) in the letters of the screen language. */
const datePlaceholder = computed(() => (locale.value.startsWith('de') ? 'TT.MM.JJJJ' : 'DD.MM.YYYY'))
const textLimit = computed(() => textLimitOf(props.element))
const textValue = computed(() => (typeof props.modelValue === 'string' ? props.modelValue : ''))
const listValue = computed(() => (Array.isArray(props.modelValue) ? props.modelValue : []))
const showSpecify = computed(() => isSpecifyChosen(props.element, props.modelValue))
/** With "Other" chosen the question has its answer, so what is missing is the text. */
const specifyMissing = computed(() => Boolean(props.missing) && showSpecify.value)

const optionLabel = (option: IFormElementOption) => localizedText(option.label, locale.value)
/** FDPG-7: the info text of an option; one language only shows in both, none in either: no "?". */
const optionHelp = (option: IFormElementOption) => localizedText(option.help, locale.value)
const optionHelpId = (option: IFormElementOption) =>
  `configured-question-option-help-${props.element.fieldId}-${option.optionId}`
/** The options whose info text is open. Opening one leaves the others as they are. */
const openOptionHelp = ref(new Set<string>())
const isOptionHelpOpen = (option: IFormElementOption) => openOptionHelp.value.has(option.optionId ?? '')
const toggleOptionHelp = (option: IFormElementOption) => {
  const open = new Set(openOptionHelp.value)
  const id = option.optionId ?? ''
  if (open.has(id)) {
    open.delete(id)
  } else {
    open.add(id)
  }
  openOptionHelp.value = open
}

const setValue = (value: unknown) => emit('update:modelValue', value)

/** FDPG-10 basic styles: one of two fixed width classes; the DataSourceAdmin never writes CSS. */
const widthClass = computed(() => {
  if (props.element.width === ElementWidth.Medium) {
    return 'configured-question--medium'
  }
  return props.element.width === ElementWidth.Short ? 'configured-question--short' : undefined
})

/** The phone keyboard that fits a short text's format (FDPG-10). */
const inputMode = computed(() => {
  switch (props.element.format) {
    case ShortTextFormat.Email:
      return 'email'
    case ShortTextFormat.Number:
      return 'decimal'
    case ShortTextFormat.Url:
      return 'url'
    default:
      return undefined
  }
})

/** The suggestions of a list with suggestions in the screen language; a suggestion offered twice shows once. */
const suggestions = computed(() => [
  ...new Set(options.value.map((option) => optionLabel(option).trim()).filter((text) => text.length > 0)),
])

/**
 * The entries of a list with suggestions: trimmed, blank ones and repeats left out, each cut to 500 characters, as
 * the API takes them. No entry left: no answer.
 */
const setEntries = (entries: unknown[]) => {
  const texts = [
    ...new Set(
      entries
        .filter((entry): entry is string => typeof entry === 'string')
        .map((entry) => entry.trim().slice(0, SUGGESTION_MAX_LENGTH))
        .filter((entry) => entry.length > 0),
    ),
  ].slice(0, SUGGEST_LIST_MAX_ENTRIES)
  setValue(texts.length ? texts : undefined)
}

const rangeValue = computed(() => {
  const { from, to } = dateRangeOf(props.modelValue)
  return from || to ? [from, to] : undefined
})

/** The calendar answers both dates or none. */
const setRange = (value: [string, string] | null | undefined) =>
  setValue(value?.[0] && value?.[1] ? { from: value[0], to: value[1] } : undefined)

/** The text under a question shown as missing (FDPG-7, FDPG-10). */
const errorText = computed(() => {
  if (specifyMissing.value) {
    return t('proposal.configuredForm_pleaseSpecify')
  }
  if (props.problem === 'ANSWER_INVALID_FORMAT' && props.element.format) {
    return t(`proposal.configuredForm_invalidFormat_${props.element.format}`)
  }
  return t(`proposal.answerProblem_${props.problem ?? 'ANSWER_REQUIRED'}`)
})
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

  &__option {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }

  /*
   * An option's help box sits inside Element Plus's choice group, which sets its font size (and the checkbox
   * group's line height) to 0: without its own, the box opens empty (Maria, 17 December 2026).
   */
  &__help {
    background: var(--el-fill-color-light);
    padding: 8px 12px;
    white-space: pre-wrap;
    font-size: var(--el-font-size-base);
    line-height: 1.5;
  }

  &__required {
    color: var(--el-color-danger);
    margin-left: 4px;
  }

  &__error {
    margin: 0;
    font-size: 14px;
    color: $error;
  }

  &.is-missing &__label {
    color: $error;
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

  &.is-missing :deep(.el-input__wrapper),
  &.is-missing :deep(.el-textarea__inner),
  &.is-missing:not(.is-specify-missing) :deep(.el-select__wrapper) {
    box-shadow: 0 0 0 1px $error inset !important;
  }

  &__choices {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
  }

  /* FDPG-10 basic styles: the answer box narrower than the page; the label, help and example keep the full width. */
  &--medium > :deep(.el-input),
  &--medium > :deep(.el-select),
  &--medium > :deep(.el-date-editor) {
    max-width: 480px;
  }

  &--short > :deep(.el-input),
  &--short > :deep(.el-select),
  &--short > :deep(.el-date-editor) {
    max-width: 240px;
  }
}
</style>
