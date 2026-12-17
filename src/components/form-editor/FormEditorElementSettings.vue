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

      <!-- FDPG-10: formatted text with the guide's editor and formats; the API cleans it on save. -->
      <el-form-item
        v-if="element.type === FormElementType.FormattedText"
        :label="t('admin.formEditor_formattedText')"
        data-testid="form-editor-formatted"
      >
        <div class="form-editor-settings__stack">
          <div v-for="language in LANGUAGES" :key="language">
            <span class="form-editor-settings__language">{{ languageName(language) }}</span>
            <FdpgTextEditor
              :model-value="element.text?.[language] ?? ''"
              :max-length="FORMATTED_TEXT_MAX_LENGTH"
              :formats="TEXT_EDITOR_FORMATS"
              :data-testid="`form-editor-formatted-${language}`"
              @update:model-value="(value: string) => setText('text', language, value)"
            />
          </div>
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

      <el-form-item
        v-if="element.type === FormElementType.ShortText"
        :label="t('admin.formEditor_format')"
        data-testid="form-editor-format-item"
      >
        <el-select
          :model-value="element.format ?? ''"
          clearable
          :placeholder="t('admin.formEditor_formatAny')"
          :aria-label="t('admin.formEditor_format')"
          data-testid="form-editor-format"
          @update:model-value="setFormat"
        >
          <el-option
            v-for="format in FORMATS"
            :key="format"
            :value="format"
            :label="t(`admin.formEditor_format_${format}`)"
          />
        </el-select>
        <p class="form-editor-settings__hint">{{ t('admin.formEditor_formatHint') }}</p>
      </el-form-item>

      <el-form-item
        v-if="hasOptions"
        :label="t(isChoice ? 'admin.formEditor_options' : 'admin.formEditor_suggestions')"
      >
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
              class="form-editor-settings__option-label"
              size="small"
              :aria-label="t('admin.formEditor_optionLabel', { n: index + 1, language: languageName(language) })"
              :placeholder="languageName(language)"
            />
            <el-checkbox
              v-if="isChoice"
              :model-value="!!option.specify"
              class="form-editor-settings__option-specify"
              size="small"
              :data-testid="`form-editor-option-specify-${index}`"
              @update:model-value="(on: string | number | boolean) => setSpecify(index, !!on)"
            >
              {{ t('admin.formEditor_optionSpecify') }}
            </el-checkbox>
            <el-button
              class="form-editor-settings__option-remove"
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
          <p v-if="isChoice" class="form-editor-settings__hint">{{ t('admin.formEditor_optionSpecifyHint') }}</p>
          <p v-else class="form-editor-settings__hint" data-testid="form-editor-suggestions-hint">
            {{ t('admin.formEditor_suggestionsHint') }}
          </p>
          <el-button size="small" text type="primary" data-testid="form-editor-option-add" @click="addOption">
            {{ t('admin.formEditor_optionAdd') }}
          </el-button>
        </div>
      </el-form-item>

      <!-- FDPG-10 basic styles: fixed choices the web app maps to its own classes, never free CSS. -->
      <el-form-item v-if="WIDTH_TYPES.includes(element.type)" :label="t('admin.formEditor_width')">
        <el-radio-group
          :model-value="element.width ?? ElementWidth.Full"
          size="small"
          :aria-label="t('admin.formEditor_width')"
          data-testid="form-editor-width"
          @update:model-value="setWidth"
        >
          <el-radio-button v-for="width in WIDTHS" :key="width" :value="width">
            {{ t(`admin.formEditor_width_${width}`) }}
          </el-radio-button>
        </el-radio-group>
      </el-form-item>

      <el-form-item v-if="EMPHASIS_TYPES.includes(element.type)" :label="t('admin.formEditor_emphasis')">
        <el-radio-group
          :model-value="element.emphasis ?? TextEmphasis.Note"
          size="small"
          :aria-label="t('admin.formEditor_emphasis')"
          data-testid="form-editor-emphasis"
          @update:model-value="setEmphasis"
        >
          <el-radio-button v-for="emphasis in EMPHASES" :key="emphasis" :value="emphasis">
            {{ t(`admin.formEditor_emphasis_${emphasis}`) }}
          </el-radio-button>
        </el-radio-group>
      </el-form-item>

      <p
        v-if="element.type === FormElementType.Group"
        class="form-editor-settings__hint"
        data-testid="form-editor-group-hint"
      >
        {{ t('admin.formEditor_groupHint') }}
      </p>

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

      <el-form-item v-if="groups.length || element.groupId" :label="t('admin.formEditor_inGroup')">
        <el-select
          :model-value="element.groupId ?? ''"
          clearable
          :placeholder="t('admin.formEditor_inGroupNone')"
          :aria-label="t('admin.formEditor_inGroup')"
          data-testid="form-editor-group"
          @update:model-value="(groupId: string | undefined) => joinGroup(elements, element, groupId || undefined)"
        >
          <el-option
            v-for="group in groups"
            :key="group.fieldId"
            :value="group.fieldId!"
            :label="localizedText(group.label, locale) || t('admin.formEditor_noLabel')"
          />
        </el-select>
      </el-form-item>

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
 * parameters (FDPG-10, FDPG-12, FDPG-23, FDPG-24) with the format of a short text, the suggestions of a list with
 * suggestions and the basic styles (width, emphasis), its page, "Required", its group and its follow-up rule (FDPG-11).
 * Changes go straight into the draft, which the editor saves. Of "Type of use" (FDPG-7) only the options and the
 * help text are the data source's: its label, page and "Required" are shown, never offered, and it is neither
 * moved nor removed.
 */
import FdpgTextEditor from '@/components/FdpgTextEditor.vue'
import {
  ElementWidth,
  FormElementType,
  type IFormElement,
  type IFormElementOption,
  ShortTextFormat,
  TextEmphasis,
} from '@/types/form-definition.types'
import { CHOICE_TYPES, EMPHASIS_TYPES, isAnswerable, OPTION_TYPES, WIDTH_TYPES } from '@/utils/configured-form'
import {
  canBeFollowUp,
  EDITOR_PAGE_TITLE_KEYS,
  EDITOR_PAGES,
  EXAMPLE_MAX_LENGTH,
  FORMATTED_TEXT_MAX_LENGTH,
  groupCandidates,
  hasFollowUps,
  isTypeOfUse,
  joinGroup,
  TEXT_TYPES,
  triggerCandidates,
} from '@/utils/form-editor.util'
import { localizedText } from '@/utils/localized-text.util'
import { TEXT_EDITOR_FORMATS } from '@/utils/text-editor-formats.util'
import { ArrowDown, ArrowUp, Close } from '@element-plus/icons-vue'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

type Language = 'de' | 'en'
const LANGUAGES: readonly Language[] = ['de', 'en']
const FORMATS: readonly ShortTextFormat[] = [ShortTextFormat.Email, ShortTextFormat.Number, ShortTextFormat.Url]
const WIDTHS: readonly ElementWidth[] = [ElementWidth.Full, ElementWidth.Medium, ElementWidth.Short]
const EMPHASES: readonly TextEmphasis[] = [TextEmphasis.Note, TextEmphasis.Important, TextEmphasis.Plain]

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
/** Choice questions and the suggestions of a list with suggestions (FDPG-10). */
const hasOptions = computed(() => OPTION_TYPES.includes(element.value.type))
const labelTitleKey = computed(() => {
  switch (element.value.type) {
    case FormElementType.Heading:
      return 'admin.formEditor_heading'
    case FormElementType.Group:
      return 'admin.formEditor_groupTitle'
    case FormElementType.Info:
    case FormElementType.FormattedText:
      return 'admin.formEditor_infoTitle'
    default:
      return 'admin.formEditor_question'
  }
})
const groups = computed(() => groupCandidates(props.elements, element.value))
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

/** The format of a short text (FDPG-10); none: any text. */
const setFormat = (format: ShortTextFormat | '' | undefined) => {
  if (format) {
    element.value.format = format
  } else {
    delete element.value.format
  }
}

/** Full width and a note box are the defaults, so they are not stored and change nothing against the live version. */
const setWidth = (width: string | number | boolean | undefined) => {
  if (width && width !== ElementWidth.Full) {
    element.value.width = width as ElementWidth
  } else {
    delete element.value.width
  }
}

const setEmphasis = (emphasis: string | number | boolean | undefined) => {
  if (emphasis && emphasis !== TextEmphasis.Note) {
    element.value.emphasis = emphasis as TextEmphasis
  } else {
    delete element.value.emphasis
  }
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

  // C2 (Maria, 17 December 2026): the settings panel is narrow, so each language of an option gets a line of its own,
  // with the remove button beside the first and "+ text" below.
  &__option {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 6px 8px;
    align-items: center;
    padding-bottom: 8px;
    border-bottom: 1px solid var(--el-border-color-lighter);
  }

  &__option-label,
  &__option-specify {
    grid-column: 1;
  }

  &__option-remove {
    grid-column: 2;
    grid-row: 1;
  }

  &__option-help {
    grid-column: 1;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
  }

  &__language {
    display: block;
    font-size: 12px;
    color: var(--el-text-color-secondary);
    margin-bottom: 4px;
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
