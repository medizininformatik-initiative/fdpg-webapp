<template>
  <div class="configured-question-list" :data-testid="`configured-question-list-${page}`">
    <template v-for="block in blocks" :key="block.element.fieldId">
      <!-- FDPG-10: a group is a fieldset with its title as legend; it shows while any of its questions shows. -->
      <fieldset
        v-if="block.element.type === FormElementType.Group"
        class="configured-question-list__group"
        :data-testid="`configured-group-${block.element.fieldId}`"
      >
        <legend class="configured-question-list__legend">{{ localizedText(block.element.label, locale) }}</legend>
        <template v-for="element in block.members" :key="element.fieldId">
          <ConfiguredQuestion
            v-if="isAnswerable(element)"
            :class="{ 'is-follow-up': element.condition }"
            :element="element"
            :model-value="modelValue[element.fieldId!]"
            :specify="modelValue[specifyKey(element.fieldId!)]"
            :read-only="readOnly"
            :missing="isShownAsMissing(element)"
            :problem="problemOf(element)"
            @update:model-value="(value: unknown) => setValue(element, value)"
            @update:specify="(value?: string) => setSpecify(element, value)"
          />
          <ConfiguredTextElement v-else :class="{ 'is-follow-up': element.condition }" :element="element" />
        </template>
      </fieldset>
      <ConfiguredQuestion
        v-else-if="isAnswerable(block.element)"
        :class="{ 'is-follow-up': block.element.condition }"
        :element="block.element"
        :model-value="modelValue[block.element.fieldId!]"
        :specify="modelValue[specifyKey(block.element.fieldId!)]"
        :read-only="readOnly"
        :missing="isShownAsMissing(block.element)"
        :problem="problemOf(block.element)"
        @update:model-value="(value: unknown) => setValue(block.element, value)"
        @update:specify="(value?: string) => setSpecify(block.element, value)"
      />
      <ConfiguredTextElement v-else :class="{ 'is-follow-up': block.element.condition }" :element="block.element" />
    </template>
  </div>
</template>

<script setup lang="ts">
/**
 * A configured data source's own questions, headings, information texts, groups and formatted texts on one wizard
 * page (FDPG-9, FDPG-10, FDPG-12), in their order and without the retired ones. A follow-up question (FDPG-11) shows
 * only while its trigger has one of its options, indented under it, also inside a group. The questions of a group
 * show in its box. Used by the wizard and, read-only, by the preview (FDPG-17).
 */
import ConfiguredQuestion from '@/components/configured-form/ConfiguredQuestion.vue'
import ConfiguredTextElement from '@/components/configured-form/ConfiguredTextElement.vue'
import { FormElementType, type IFormElement } from '@/types/form-definition.types'
import {
  answerProblemOf,
  type ConfiguredAnswers,
  groupOf,
  isAnswerable,
  isSpecifyChosen,
  isSpecifyTextMissing,
  missingAnswersOfPage,
  specifyKey,
  visibleQuestionsOfPage,
} from '@/utils/configured-form'
import { localizedText } from '@/utils/localized-text.util'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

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

const { locale } = useI18n()

const questions = computed(() => visibleQuestionsOfPage(props.elements, props.page, props.modelValue))

/**
 * The page as blocks: each element outside a group alone, each group with its visible questions (FDPG-10). A group
 * none of whose questions shows is left out, so researchers never see an empty box.
 */
const blocks = computed(() => {
  const inGroup = (element: IFormElement) => groupOf(element, props.elements) !== undefined
  return questions.value
    .filter((element) => !inGroup(element))
    .map((element) => ({
      element,
      members:
        element.type === FormElementType.Group
          ? questions.value.filter((member) => inGroup(member) && member.groupId === element.fieldId)
          : [],
    }))
    .filter((block) => block.element.type !== FormElementType.Group || block.members.length > 0)
})

/** What to say under a question shown as missing (FDPG-10): the text-key suffix of `proposal.answerProblem_`. */
const problemOf = (element: IFormElement): string | undefined => answerProblemOf(element, props.modelValue)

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
/* A group (FDPG-10): a framed box with its title on the frame, as the portal's cards look. */
.configured-question-list__group {
  border: 1px solid var(--el-border-color);
  border-radius: 4px;
  padding: 8px 16px 0;
  margin: 0 0 24px;
  min-width: 0;
}

.configured-question-list__legend {
  font-weight: 700;
  padding: 0 8px;
}

/* A follow-up question (FDPG-11) sits indented under its trigger. */
.is-follow-up {
  margin-left: 24px;
  padding-left: 12px;
  border-left: 2px solid var(--el-border-color);
}
</style>
