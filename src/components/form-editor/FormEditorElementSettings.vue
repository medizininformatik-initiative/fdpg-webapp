<template>
  <div class="form-editor-settings" data-testid="form-editor-settings">
    <el-form label-position="top" @submit.prevent>
      <el-form-item :label="t(labelTitleKey)">
        <div v-if="fixed" class="form-editor-settings__stack" data-testid="form-editor-fixed">
          <strong>{{ localizedText(element.label, locale) }}</strong>
          <p class="form-editor-settings__hint">{{ t('admin.formEditor_typeOfUseFixed') }}</p>
        </div>
        <div v-else class="form-editor-settings__pair">
          <el-input
            v-for="language in LANGUAGES"
            :key="language"
            v-model="element.label[language]"
            type="textarea"
            :rows="2"
            :aria-label="`${t(labelTitleKey)} (${languageName(language)})`"
            :placeholder="languageName(language)"
            :data-testid="`form-editor-label-${language}`"
          />
        </div>
      </el-form-item>

      <el-form-item v-if="element.type === FormElementType.Info" :label="t('admin.formEditor_infoText')">
        <div class="form-editor-settings__pair">
          <el-input
            v-for="language in LANGUAGES"
            :key="language"
            :model-value="element.text?.[language] ?? ''"
            @update:model-value="setText('text', language, $event)"
            type="textarea"
            :rows="3"
            :aria-label="`${t('admin.formEditor_infoText')} (${languageName(language)})`"
            :placeholder="languageName(language)"
            :data-testid="`form-editor-text-${language}`"
          />
        </div>
      </el-form-item>

      <el-form-item v-if="answerable" :label="t('admin.formEditor_help')">
        <div class="form-editor-settings__pair">
          <el-input
            v-for="language in LANGUAGES"
            :key="language"
            :model-value="element.help?.[language] ?? ''"
            @update:model-value="setText('help', language, $event)"
            type="textarea"
            :rows="2"
            :aria-label="`${t('admin.formEditor_help')} (${languageName(language)})`"
            :placeholder="languageName(language)"
            :data-testid="`form-editor-help-${language}`"
          />
        </div>
      </el-form-item>

      <el-form-item v-if="TEXT_TYPES.includes(element.type)" :label="t('admin.formEditor_example')">
        <div class="form-editor-settings__pair">
          <el-input
            v-for="language in LANGUAGES"
            :key="language"
            :model-value="element.example?.[language] ?? ''"
            @update:model-value="setText('example', language, $event)"
            type="textarea"
            :rows="2"
            :maxlength="EXAMPLE_MAX_LENGTH"
            show-word-limit
            :aria-label="`${t('admin.formEditor_example')} (${languageName(language)})`"
            :placeholder="languageName(language)"
            :data-testid="`form-editor-example-${language}`"
          />
        </div>
      </el-form-item>

      <el-form-item v-if="isChoice" :label="t('admin.formEditor_options')">
        <div class="form-editor-settings__options">
          <div
            v-for="(option, index) in element.options"
            :key="keyOf(option)"
            class="form-editor-settings__option"
            :data-testid="`form-editor-option-${index}`"
          >
            <el-input
              v-for="language in LANGUAGES"
              :key="language"
              v-model="option.label[language]"
              size="small"
              :aria-label="t('admin.formEditor_optionLabel', { n: index + 1, language: languageName(language) })"
              :placeholder="languageName(language)"
            />
            <el-checkbox
              :model-value="!!option.specify"
              size="small"
              :data-testid="`form-editor-option-specify-${index}`"
              @update:model-value="(on: string | number | boolean) => setSpecify(index, !!on)"
            >
              {{ t('admin.formEditor_optionSpecify') }}
            </el-checkbox>
            <el-button
              size="small"
              text
              :icon="Close"
              :aria-label="t('admin.formEditor_optionRemove', { n: index + 1 })"
              @click="removeOption(index)"
            />
            <div v-if="fixed" class="form-editor-settings__option-help">
              <el-input
                v-for="language in LANGUAGES"
                :key="language"
                :model-value="option.help?.[language] ?? ''"
                @update:model-value="setOptionHelp(option, language, $event)"
                type="textarea"
                :rows="2"
                size="small"
                :aria-label="t('admin.formEditor_optionHelp', { n: index + 1, language: languageName(language) })"
                :placeholder="`${t('admin.formEditor_optionHelpPlaceholder')} (${languageName(language)})`"
                :data-testid="`form-editor-option-help-${index}-${language}`"
              />
            </div>
          </div>
          <p v-if="fixed" class="form-editor-settings__hint" data-testid="form-editor-option-help-hint">
            {{ t('admin.formEditor_optionHelpHint') }}
          </p>
          <p class="form-editor-settings__hint">{{ t('admin.formEditor_optionSpecifyHint') }}</p>
          <el-button size="small" text type="primary" data-testid="form-editor-option-add" @click="addOption">
            {{ t('admin.formEditor_optionAdd') }}
          </el-button>
        </div>
      </el-form-item>

      <el-form-item v-if="!fixed" :label="t('admin.formEditor_page')">
        <el-select
          :model-value="element.page"
          :aria-label="t('admin.formEditor_page')"
          data-testid="form-editor-page"
          @update:model-value="(page: number) => emit('page', page)"
        >
          <el-option
            v-for="page in EDITOR_PAGES"
            :key="page"
            :value="page"
            :label="`${page}. ${t(EDITOR_PAGE_TITLE_KEYS[page])}`"
          />
        </el-select>
      </el-form-item>

      <div v-if="answerable && !fixed" class="form-editor-settings__flag">
        <span>{{ t('admin.formEditor_required') }}</span>
        <el-switch
          v-model="element.required"
          :aria-label="t('admin.formEditor_required')"
          data-testid="form-editor-required"
        />
      </div>

      <el-form-item v-if="canBeFollowUp(element)" :label="t('admin.formEditor_followUp')">
        <p v-if="opensFollowUps" class="form-editor-settings__hint" data-testid="form-editor-followup-trigger">
          {{ t('admin.formEditor_followUpIsTrigger') }}
        </p>
        <div v-else class="form-editor-settings__stack">
          <el-select
            :model-value="element.condition?.fieldId ?? ''"
            clearable
            :placeholder="t('admin.formEditor_followUpAlways')"
            :aria-label="t('admin.formEditor_followUp')"
            data-testid="form-editor-followup"
            @update:model-value="setTrigger"
          >
            <el-option
              v-for="trigger in triggers"
              :key="trigger.fieldId"
              :value="trigger.fieldId!"
              :label="localizedText(trigger.label, locale) || t('admin.formEditor_noLabel')"
            />
          </el-select>
          <el-select
            v-if="element.condition"
            v-model="element.condition.optionIds"
            multiple
            :placeholder="t('admin.formEditor_followUpAnswers')"
            :aria-label="t('admin.formEditor_followUpAnswers')"
            data-testid="form-editor-followup-options"
          >
            <el-option
              v-for="option in triggerOptions"
              :key="option.optionId"
              :value="option.optionId!"
              :label="localizedText(option.label, locale) || t('admin.formEditor_noLabel')"
            />
          </el-select>
          <p v-if="triggers.length === 0 && !element.condition" class="form-editor-settings__hint">
            {{ t('admin.formEditor_followUpNone') }}
          </p>
        </div>
      </el-form-item>
    </el-form>

    <div v-if="!fixed" class="form-editor-settings__actions">
      <el-button
        size="small"
        :icon="ArrowUp"
        :aria-label="t('admin.formEditor_moveUp')"
        data-testid="form-editor-move-up"
        @click="emit('move', -1)"
      />
      <el-button
        size="small"
        :icon="ArrowDown"
        :aria-label="t('admin.formEditor_moveDown')"
        data-testid="form-editor-move-down"
        @click="emit('move', 1)"
      />
      <span class="form-editor-settings__spacer" />
      <el-button size="small" text type="danger" data-testid="form-editor-remove" @click="emit('remove')">
        {{ released ? t('admin.formEditor_retire') : t('admin.formEditor_remove') }}
      </el-button>
    </div>
    <p v-if="released && !fixed" class="form-editor-settings__hint form-editor-settings__hint--right">
      {{ t('admin.formEditor_retireHint') }}
    </p>
  </div>
</template>

<script setup lang="ts">
/**
 * "Field settings" of the element chosen on the canvas (FDPG-13): its texts in German and English, its type's
 * parameters (FDPG-10, FDPG-12, FDPG-23, FDPG-24), its page, "Required" and its follow-up rule (FDPG-11).
 * Changes go straight into the draft, which the editor saves. Of "Type of use" (FDPG-7) only the options and the
 * help text are the data source's: its label, page and "Required" are shown, never offered, and it is neither
 * moved nor removed.
 */
import { FormElementType, type IFormElement, type IFormElementOption } from '@/types/form-definition.types'
import { CHOICE_TYPES, isAnswerable } from '@/utils/configured-form'
import {
  canBeFollowUp,
  EDITOR_PAGE_TITLE_KEYS,
  EDITOR_PAGES,
  EXAMPLE_MAX_LENGTH,
  hasFollowUps,
  isTypeOfUse,
  TEXT_TYPES,
  triggerCandidates,
} from '@/utils/form-editor.util'
import { localizedText } from '@/utils/localized-text.util'
import { ArrowDown, ArrowUp, Close } from '@element-plus/icons-vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

type Language = 'de' | 'en'
const LANGUAGES: readonly Language[] = ['de', 'en']

const element = defineModel<IFormElement>('element', { required: true })
const props = defineProps<{
  /** Every element of the draft, for the follow-up rule. */
  elements: IFormElement[]
  /** Whether a released version holds the element: then it is retired, never removed (FDPG-9). */
  released: boolean
}>()
const emit = defineEmits<{ move: [direction: -1 | 1]; page: [page: number]; remove: [] }>()

const { t, locale } = useI18n()

const answerable = computed(() => isAnswerable(element.value))
/** "Type of use": the API fixes everything but its options and help text. */
const fixed = computed(() => isTypeOfUse(element.value))
const isChoice = computed(() => CHOICE_TYPES.includes(element.value.type))
const labelTitleKey = computed(() => {
  if (element.value.type === FormElementType.Heading) {
    return 'admin.formEditor_heading'
  }
  return element.value.type === FormElementType.Info ? 'admin.formEditor_infoTitle' : 'admin.formEditor_question'
})
const triggers = computed(() => triggerCandidates(props.elements, element.value))
const opensFollowUps = computed(() => hasFollowUps(props.elements, element.value))
const triggerOptions = computed(() => {
  const trigger = props.elements.find((candidate) => candidate.fieldId === element.value.condition?.fieldId)
  return (trigger?.options ?? []).filter((option) => !!option.optionId)
})

const languageName = (language: Language) => (language === 'en' ? t('admin.guide_english') : t('admin.guide_german'))

/**
 * Writes one language of a text. The text object is created only when the DataSourceAdmin types, so opening the
 * settings of a question changes nothing in the draft.
 */
const setText = (field: 'help' | 'text' | 'example', language: Language, value: string) => {
  element.value[field] = { ...element.value[field], [language]: value }
}

// Stable keys for the options while they are added and removed; never sent to the API.
const keys = new WeakMap<object, number>()
let nextKey = 1
const keyOf = (option: IFormElementOption): number => {
  if (!keys.has(option)) {
    keys.set(option, nextKey++)
  }
  return keys.get(option)!
}

const addOption = () => {
  element.value.options = [...(element.value.options ?? []), { label: {} }]
}

const removeOption = (index: number) => {
  const removed = element.value.options?.[index]
  element.value.options = (element.value.options ?? []).filter((_, position) => position !== index)
  // A follow-up rule on this question's answers keeps no option that is gone.
  if (removed?.optionId) {
    props.elements
      .filter((candidate) => candidate.condition?.fieldId === element.value.fieldId)
      .forEach((follower) => {
        follower.condition!.optionIds = follower.condition!.optionIds.filter((id) => id !== removed.optionId)
      })
  }
}

/** "+ text" ("Other, please specify"): one option per question (FDPG-10). */
const setSpecify = (index: number, on: boolean) => {
  element.value.options = (element.value.options ?? []).map((option, position) => {
    const specify = position === index ? on : on ? false : !!option.specify
    // Keeps the option's other settings, such as the info text of a "Type of use" option (FDPG-7).
    const changed: IFormElementOption = { ...option }
    delete changed.specify
    return specify ? { ...changed, specify: true } : changed
  })
}

/** The info text of a "Type of use" option (FDPG-7), created only when the DataSourceAdmin types, like `setText`. */
const setOptionHelp = (option: IFormElementOption, language: Language, value: string) => {
  option.help = { ...option.help, [language]: value }
}

const setTrigger = (fieldId: string | undefined) => {
  element.value.condition = fieldId ? { fieldId, optionIds: [] } : undefined
}
</script>

<style lang="scss" scoped>
.form-editor-settings {
  &__pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    width: 100%;
  }

  &__options {
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: 100%;
  }

  &__option {
    display: grid;
    grid-template-columns: 1fr 1fr auto auto;
    gap: 8px;
    align-items: center;
  }

  &__option-help {
    grid-column: 1 / -1;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    padding-bottom: 8px;
    border-bottom: 1px solid var(--el-border-color-lighter);
  }

  &__stack {
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: 100%;
  }

  &__flag {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 16px;
  }

  &__hint {
    margin: 0;
    font-size: 13px;
    color: var(--el-text-color-secondary);

    &--right {
      text-align: right;
      margin-top: 8px;
    }
  }

  &__actions {
    display: flex;
    gap: 8px;
    align-items: center;
  }

  &__spacer {
    flex: 1;
  }
}
</style>
