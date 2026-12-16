<template>
  <!--
    The configured data sources' parts of an application, read-only, one tab per data source (PHASE1-RULES
    decision 9, TMF row T-16): the review page and the application details. The data source's name stands on its
    tab only. MII and DIfE applications have no configured part, so they never show it.
  -->
  <section
    v-if="parts.length"
    role="region"
    class="configured-parts-tabbed print-region"
    data-testid="configured-parts-tabbed"
    :aria-labelledby="titleId"
  >
    <component :is="headline" :id="titleId" class="configured-parts-tabbed__title" :class="titleClass">
      {{ number === undefined ? '' : `${number}. ` }}{{ t('proposal.configuredSummary_partsTitle') }}
    </component>
    <ConfiguredPartTabs
      :tabs="tabs"
      :id-prefix="idPrefix"
      :label="t('proposal.configuredSummary_partsTitle')"
      test-id="configured-parts-tabs"
    >
      <template #default="{ tab }">
        <ConfiguredPartSummary :parts="[partOf(tab.key)]" :headline="headline" :number-from="number" hide-title />
        <!-- What else belongs to the part, for example Method B's waves and variables (FDPG-32). -->
        <slot name="extra" :part="partOf(tab.key)" />
      </template>
    </ConfiguredPartTabs>
  </section>
</template>

<script setup lang="ts">
import ConfiguredPartSummary from '@/components/configured-form/ConfiguredPartSummary.vue'
import ConfiguredPartTabs from '@/components/configured-form/ConfiguredPartTabs.vue'
import type { ConfiguredSummaryPart } from '@/types/configured-print-part.types'
import { localizedText } from '@/utils/localized-text.util'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const props = withDefaults(
  defineProps<{
    parts: ConfiguredSummaryPart[]
    /** The section's heading; each page of a part takes the next level. */
    headline?: 'h2' | 'h3'
    /** When given, the section and its pages are numbered from it, as the review page numbers its sections. */
    number?: number
    /** Keeps the ids unique when a page shows the parts more than once. */
    idPrefix?: string
    /** The page's own heading class, so the section looks like its neighbours. */
    titleClass?: string
  }>(),
  { headline: 'h2', number: undefined, idPrefix: 'configured-summary', titleClass: undefined },
)

defineSlots<{ extra?(props: { part: ConfiguredSummaryPart }): unknown }>()

const { t, locale } = useI18n()

const titleId = computed(() => `${props.idPrefix}-title`)

const tabs = computed(() =>
  props.parts.map((part) => ({
    key: part.key,
    name: part.shortName || localizedText(part.name, locale.value) || part.key,
  })),
)

const partOf = (key: string) => props.parts.find((part) => part.key === key)!
</script>

<style lang="scss" scoped>
.configured-parts-tabbed {
  margin-top: 24px;

  &__title {
    margin-bottom: 12px;
  }
}
</style>
