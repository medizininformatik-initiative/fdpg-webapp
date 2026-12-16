<template>
  <div class="configured-question-list" :data-testid="`configured-question-list-${page}`">
    <template v-for="element in questions" :key="element.fieldId">
      <ConfiguredQuestion
        v-if="isAnswerable(element)"
        :class="{ 'is-follow-up': element.condition }"
        :element="element"
        :model-value="modelValue[element.fieldId!]"
        :specify="modelValue[specifyKey(element.fieldId!)]"
        :read-only="readOnly"
        :missing="isShownAsMissing(element)"
        @update:model-value="(value: unknown) => setValue(element, value)"
        @update:specify="(value?: string) => setSpecify(element, value)"
      />
      <ConfiguredTextElement v-else :class="{ 'is-follow-up': element.condition }" :element="element" />
    </template>
  </div>
</template>

<script setup lang="ts">
/**
 * A configured data source's own questions, headings and information texts on one wizard page (FDPG-9,
 * FDPG-10, FDPG-12), in their order and without the retired ones. A follow-up question (FDPG-11) shows only
 * while its trigger has one of its options, indented under it. Used by the wizard and, read-only, by the
 * preview (FDPG-17).
 */
import ConfiguredQuestion from '@/components/configured-form/ConfiguredQuestion.vue'
import ConfiguredTextElement from '@/components/configured-form/ConfiguredTextElement.vue'
import type { IFormElement } from '@/types/form-definition.types'
import {
  type ConfiguredAnswers,
  isAnswerable,
  isSpecifyChosen,
  isSpecifyTextMissing,
  missingAnswersOfPage,
  specifyKey,
  visibleQuestionsOfPage,
} from '@/utils/configured-form'
import { computed, ref } from 'vue'

const props = withDefaults(
  defineProps<{
    elements: IFormElement[]
    page: number
    modelValue?: ConfiguredAnswers
    readOnly?: boolean
    /** Marks every question that still needs an answer in red (FDPG-7). */
    showMissing?: boolean
  }>(),
  { modelValue: () => ({}), readOnly: false, showMissing: false },
)

const emit = defineEmits<{ 'update:modelValue': [answers: ConfiguredAnswers] }>()

const questions = computed(() => visibleQuestionsOfPage(props.elements, props.page, props.modelValue))

const missingIds = computed(
  () => new Set(missingAnswersOfPage(props.elements, props.page, props.modelValue).map((element) => element.fieldId)),
)
/**
 * Answers the researcher changed here, by answer key: one that is emptied again turns red at once, as the basic
 * fields do. A "please specify" text has its own key, so it is not red the moment "Other" is chosen.
 */
const changedKeys = ref(new Set<string>())
const missingKey = (element: IFormElement): string =>
  isSpecifyTextMissing(element, props.modelValue) ? specifyKey(element.fieldId!) : element.fieldId!
const isShownAsMissing = (element: IFormElement): boolean =>
  !props.readOnly &&
  missingIds.value.has(element.fieldId) &&
  (props.showMissing || changedKeys.value.has(missingKey(element)))

const withAnswer = (key: string, value: unknown): ConfiguredAnswers => {
  const answers = { ...props.modelValue }
  if (value === undefined) {
    delete answers[key]
  } else {
    answers[key] = value
  }
  return answers
}

const setSpecify = (element: IFormElement, value?: string) => {
  const key = specifyKey(element.fieldId!)
  changedKeys.value.add(key)
  emit('update:modelValue', withAnswer(key, value))
}

/**
 * A question's answer. The "please specify" text belongs to its option and goes with it, in the same update:
 * a second one would start from the old answers and bring the old choice back.
 */
const setValue = (element: IFormElement, value: unknown) => {
  changedKeys.value.add(element.fieldId!)
  const answers = withAnswer(element.fieldId!, value)
  if (!isSpecifyChosen(element, value)) {
    delete answers[specifyKey(element.fieldId!)]
    changedKeys.value.delete(specifyKey(element.fieldId!))
  }
  emit('update:modelValue', answers)
}
</script>

<style scoped lang="scss">
/* A follow-up question (FDPG-11) sits indented under its trigger. */
.is-follow-up {
  margin-left: 24px;
  padding-left: 12px;
  border-left: 2px solid var(--el-border-color);
}
</style>
