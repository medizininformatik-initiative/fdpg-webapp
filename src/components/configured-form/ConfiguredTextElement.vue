<template>
  <h4
    v-if="element.type === FormElementType.Heading"
    class="configured-text-element configured-text-element--heading"
    :data-testid="`configured-heading-${element.fieldId}`"
  >
    {{ title }}
  </h4>
  <div
    v-else-if="element.type === FormElementType.FormattedText"
    class="configured-text-element"
    :class="emphasisClass"
    role="note"
    :data-testid="`configured-formatted-${element.fieldId}`"
  >
    <strong v-if="title" class="configured-text-element__title">{{ title }}</strong>
    <!-- FDPG-10: the API cleaned this formatted text on save with the guide's rules, as the guide page shows it. -->
    <div class="configured-text-element__formatted fdpg-formatted-text" v-html="text" />
  </div>
  <div
    v-else
    class="configured-text-element"
    :class="emphasisClass"
    role="note"
    :data-testid="`configured-info-${element.fieldId}`"
  >
    <strong v-if="title" class="configured-text-element__title">{{ title }}</strong>
    <!-- Plain text with line breaks (FDPG-12): interpolated, never v-html. -->
    <p class="configured-text-element__text">{{ text }}</p>
  </div>
</template>

<script setup lang="ts">
/**
 * A heading, an information text (FDPG-12) or a formatted text (FDPG-10) between a configured data source's
 * questions. Researchers read it; it takes no answer and is never required. An information or formatted text stands
 * out as the DataSourceAdmin chose (FDPG-10 basic styles): a note box, an important box, or plain text.
 */
import { FormElementType, type IFormElement, TextEmphasis } from '@/types/form-definition.types'
import { localizedText } from '@/utils/localized-text.util'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{ element: IFormElement }>()

const { locale } = useI18n()

const title = computed(() => localizedText(props.element.label, locale.value))
const text = computed(() => localizedText(props.element.text, locale.value))
/** One of three fixed classes; the DataSourceAdmin picks the emphasis, never the CSS. */
const emphasisClass = computed(() => {
  switch (props.element.emphasis) {
    case TextEmphasis.Important:
      return 'configured-text-element--important'
    case TextEmphasis.Plain:
      return 'configured-text-element--plain'
    default:
      return 'configured-text-element--info'
  }
})
</script>

<style lang="scss" scoped>
.configured-text-element {
  &--heading {
    font-size: 18px;
    margin: 32px 0 12px;
  }

  &--info {
    border-left: 4px solid var(--el-color-primary-light-5);
    background: var(--el-color-primary-light-9);
    padding: 12px 16px;
    margin-bottom: 24px;
  }

  &--important {
    border-left: 4px solid var(--el-color-warning);
    background: var(--el-color-warning-light-9);
    padding: 12px 16px;
    margin-bottom: 24px;
  }

  &--plain {
    margin-bottom: 24px;
  }

  &__formatted {
    margin-top: 4px;

    :deep(p) {
      margin: 0 0 8px;
    }
  }

  &__text {
    margin: 4px 0 0;
    white-space: pre-wrap;
  }
}
</style>
