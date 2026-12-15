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
        @update:model-value="(value: unknown) => setAnswer(element.fieldId!, value)"
        @update:specify="(value?: string) => setAnswer(specifyKey(element.fieldId!), value)"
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
import { type ConfiguredAnswers, isAnswerable, specifyKey, visibleQuestionsOfPage } from '@/utils/configured-form'
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    elements: IFormElement[]
    page: number
    modelValue?: ConfiguredAnswers
    readOnly?: boolean
  }>(),
  { modelValue: () => ({}), readOnly: false },
)

const emit = defineEmits<{ 'update:modelValue': [answers: ConfiguredAnswers] }>()

const questions = computed(() => visibleQuestionsOfPage(props.elements, props.page, props.modelValue))

const setAnswer = (key: string, value: unknown) => {
  const answers = { ...props.modelValue }
  if (value === undefined) {
    delete answers[key]
  } else {
    answers[key] = value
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
