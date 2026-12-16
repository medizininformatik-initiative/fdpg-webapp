<template>
  <section
    v-for="(part, partIndex) in parts"
    :key="part.key"
    role="region"
    class="configured-part-summary print-region"
    :class="{ 'is-in-tab': hideTitle }"
    :data-testid="`configured-part-summary-${part.key}`"
  >
    <component :is="headline" v-if="!hideTitle" class="configured-part-summary__title">
      {{ numberOf(partIndex) }}{{ t('proposal.configuredSummary_title', { name: nameOf(part) }) }}
    </component>

    <p
      v-if="!part.form"
      class="configured-part-summary__error"
      :data-testid="`configured-part-summary-error-${part.key}`"
    >
      {{ t('proposal.configuredSummary_loadError') }}
    </p>

    <template v-else>
      <div
        v-for="(page, pageIndex) in pagesOf(part)"
        :key="page.page"
        class="configured-part-summary__page"
        :data-testid="`configured-part-summary-page-${part.key}-${page.page}`"
      >
        <component :is="subHeadline">
          {{ numberOf(partIndex, pageIndex) }}{{ t(EDITOR_PAGE_TITLE_KEYS[page.page]) }}
        </component>
        <dl class="configured-part-summary__list">
          <template v-if="page.page === WizardPage.Variables">
            <div v-if="part.variableMethod === VariableMethod.A" class="configured-part-summary__row">
              <dt>{{ t('proposal.configuredSummary_markedFile') }}</dt>
              <dd :data-testid="`configured-part-summary-file-${part.key}`">{{ part.variableFileName || EMPTY }}</dd>
            </div>
            <div class="configured-part-summary__row">
              <dt>{{ freeTextLabel(part.variableMethod, part.form.variables, locale, t) }}</dt>
              <dd class="configured-part-summary__text" :data-testid="`configured-part-summary-free-text-${part.key}`">
                {{ part.variableText || EMPTY }}
              </dd>
            </div>
            <!-- FDPG-26: the data holders asked, for a data source with more than one. -->
            <div v-if="part.dataHolderChoice" class="configured-part-summary__row">
              <dt>{{ t('proposal.configuredSummary_dataHolders') }}</dt>
              <dd :data-testid="`configured-part-summary-data-holders-${part.key}`">
                {{ dataHolderChoiceText(part.dataHolderChoice, locale, t) }}
              </dd>
            </div>
          </template>
          <template v-for="element in page.elements" :key="element.fieldId">
            <div
              v-if="element.type === FormElementType.Heading || element.type === FormElementType.Group"
              class="configured-part-summary__heading"
              role="heading"
              :aria-level="headingLevel"
            >
              {{ localizedText(element.label, locale) }}
            </div>
            <div
              v-else-if="isAnswerable(element)"
              class="configured-part-summary__row"
              :data-testid="`configured-part-summary-answer-${element.fieldId}`"
            >
              <dt>{{ localizedText(element.label, locale) }}</dt>
              <dd class="configured-part-summary__text">
                {{ answerText(element, part.answers ?? {}, locale) || EMPTY }}
              </dd>
            </div>
          </template>
        </dl>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
/**
 * A configured data source's part of an application, read-only, as text (review finding B4): the review page
 * (`ReviewProposal.vue`) and the PDF (`PrintProposal.vue`) show it after today's sections. Per page it lists the
 * data source's own questions in their order with the answers, follow-up questions only when they were asked,
 * and on page 3 the free text and, for Method A, the marked file. Information texts are left out: they ask
 * nothing. MII and DIfE applications have no parts, so they never show it.
 */
import type { ConfiguredSummaryPart } from '@/types/configured-print-part.types'
import { VariableMethod } from '@/types/data-source-config.types'
import { FormElementType, type IFormElement, WizardPage } from '@/types/form-definition.types'
import { isAnswerable, visibleQuestionsOfPage } from '@/utils/configured-form'
import { answerText } from '@/utils/configured-summary.util'
import { dataHolderChoiceText } from '@/utils/data-holder-choice.util'
import { EDITOR_PAGE_TITLE_KEYS, EDITOR_PAGES } from '@/utils/form-editor.util'
import { localizedText } from '@/utils/localized-text.util'
import { freeTextLabel } from '@/utils/variable-free-text'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const props = withDefaults(
  defineProps<{
    parts: ConfiguredSummaryPart[]
    /** The heading of each part; its pages take the next level. */
    headline?: 'h2' | 'h3'
    /** When given, the parts are numbered from it, as the PDF numbers its sections. */
    numberFrom?: number
    /** Inside a data source's tab, which already names it (decision 9): no heading of its own. */
    hideTitle?: boolean
  }>(),
  { headline: 'h2', numberFrom: undefined, hideTitle: false },
)

const { t, locale } = useI18n()

/** What an empty answer shows, as today's print cards do. */
const EMPTY = '-'

const subHeadline = computed(() => (props.headline === 'h2' ? 'h3' : 'h4'))
const headingLevel = computed(() => (props.headline === 'h2' ? 4 : 5))

/** "7. " for a part and "7.1. " for its first page, as the pages number their sections; empty without `numberFrom`. */
const numberOf = (partIndex: number, pageIndex?: number) => {
  if (props.numberFrom === undefined) {
    return ''
  }
  const number = props.numberFrom + partIndex
  return pageIndex === undefined ? `${number}. ` : `${number}.${pageIndex + 1}. `
}

const nameOf = (part: ConfiguredSummaryPart) => part.shortName || localizedText(part.name, locale.value) || part.key

/** Page 3 always shows (it holds the free text); pages 4 to 8 only when they ask something. */
const pagesOf = (part: ConfiguredSummaryPart): { page: number; elements: IFormElement[] }[] =>
  EDITOR_PAGES.map((page) => ({
    page,
    elements: visibleQuestionsOfPage(part.form?.elements, page, part.answers ?? {}).filter(
      // Information and formatted texts ask nothing (FDPG-10, FDPG-12). A group shows as a heading over its questions.
      (element) => element.type !== FormElementType.Info && element.type !== FormElementType.FormattedText,
    ),
  })).filter(({ page, elements }) => page === WizardPage.Variables || elements.some(isAnswerable))
</script>

<style lang="scss" scoped>
.configured-part-summary {
  margin-top: 24px;

  &.is-in-tab {
    margin-top: 0;
  }

  &__error {
    font-style: italic;
  }

  &__list {
    margin: 0 0 16px;
  }

  &__row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
    gap: 4px 16px;
    padding: 4px 0;
    break-inside: avoid;

    dt {
      font-weight: 600;
      overflow-wrap: anywhere;
    }

    dd {
      margin: 0;
    }
  }

  &__heading {
    font-weight: 700;
    margin: 12px 0 4px;
  }

  &__text {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
}
</style>
