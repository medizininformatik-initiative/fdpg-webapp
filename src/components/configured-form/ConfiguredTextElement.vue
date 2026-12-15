<template>
  <h4
    v-if="element.type === FormElementType.Heading"
    class="configured-text-element configured-text-element--heading"
    :data-testid="`configured-heading-${element.fieldId}`"
  >
    {{ title }}
  </h4>
  <div
    v-else
    class="configured-text-element configured-text-element--info"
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
 * A heading or an information text between a configured data source's questions (FDPG-12). Researchers read
 * it; it takes no answer and is never required.
 */
import { FormElementType, type IFormElement } from '@/types/form-definition.types'
import { localizedText } from '@/utils/localized-text.util'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{ element: IFormElement }>()

const { locale } = useI18n()

const title = computed(() => localizedText(props.element.label, locale.value))
const text = computed(() => localizedText(props.element.text, locale.value))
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

  &__text {
    margin: 4px 0 0;
    white-space: pre-wrap;
  }
}
</style>
