<template>
  <h1 class="title">{{ t('proposal.mIIUsageApplicationForm') }}</h1>
  <h2>1. {{ t(overviewSection.sectionLabel) }}</h2>
  <section v-for="(card, cardIdx) in overviewCards" :key="'card' + cardIdx" role="region">
    <PrintCard
      class="print-region"
      :dto="overview"
      :card="card"
      :number="`1.${cardIdx + 1}`"
      :headline="card.headline"
    ></PrintCard>
  </section>
  <template v-for="(section, sIdx) in getVisibleSections(sections)" :key="'section' + sIdx">
    <h2>{{ sIdx + 2 }}. {{ t(section.sectionLabel) }}</h2>

    <template v-if="section.kind === 'array' && proposalData">
      <div
        v-for="(sectionItem, sectionItemIdx) in getVisibleItems(proposalData[section.key], section)"
        :key="'item' + sectionItemIdx"
      >
        <section role="region" class="print-region">
          <h3>
            {{ `${sIdx + 2}.${sectionItemIdx + 1}.` }}
            <span v-for="(labelKey, labelKeyIdx) in section.arrayLabel" :key="labelKeyIdx">
              {{ sectionItem[section.arrayLabelKey][labelKey.key] ?? labelKey.key }}
            </span>
          </h3>
          <template v-for="(card, cardIdx) in getVisibleCards(section.mapping, sectionItem)" :key="'card' + cardIdx">
            <PrintCard
              :dto="sectionItem"
              :card="card"
              headline="h4"
              :number="`${sIdx + 2}.${sectionItemIdx + 1}.${cardIdx + 1}`"
            ></PrintCard>
          </template>
        </section>
      </div>
    </template>

    <section v-else-if="section.kind === 'single' && proposalData" role="region" class="print-region">
      <PrintCard :dto="proposalData" :card="section.card" :number="`${sIdx + 2}`"></PrintCard>
    </section>

    <template v-else-if="section.kind === 'object' && proposalData">
      <section
        v-for="(card, cardIdx) in getVisibleCards(section.mapping, proposalData[section.key])"
        :key="'card' + cardIdx"
        role="region"
        class="print-region"
      >
        <PrintCard :dto="proposalData[section.key]" :card="card" :number="`${sIdx + 2}.${cardIdx + 1}`"></PrintCard>
      </section>
    </template>
  </template>

  <!-- B4: each configured data source's own part, read-only; MII and DIfE applications have none. -->
  <ConfiguredPartSummary
    v-if="configuredParts.length"
    :parts="configuredParts"
    :number-from="getVisibleSections(sections).length + 2"
  />

  <h2>{{ numberAfterSections + 2 }}. {{ t(dataPrivacySection.sectionLabel) }}</h2>
  <section v-for="(card, cardIdx) in dataPrivacySection.mapping" :key="'privacy-card' + cardIdx" role="region">
    <PrintCard
      class="print-region"
      :dto="dataPrivacyOverview"
      :card="card"
      :number="`${numberAfterSections + 2}.${cardIdx + 1}`"
    ></PrintCard>
  </section>

  <!-- FDPG-6: the final-check statements confirmed at the latest hand-in, with the texts as they were then. -->
  <template v-if="lastConfirmation">
    <h2>{{ numberAfterSections + 3 }}. {{ t('proposal.finalCheck_statementsTitle') }}</h2>
    <section role="region" class="print-region" data-testid="print-final-check">
      <p>
        {{
          t('proposal.finalCheck_confirmedAt', {
            version: handedInVersionLabel(lastConfirmation.proposalVersion),
            date: getLocaleDateTimeString(lastConfirmation.confirmedAt),
          })
        }}
      </p>
      <ul>
        <li v-for="statement in lastConfirmation.statements" :key="statement.statementId">
          <div class="fdpg-formatted-text" v-html="localizedText(statement.text, locale)" />
        </li>
      </ul>
      <!-- FDPG-6: the statements of each chosen data source, as its form version worded them. -->
      <template v-for="source in lastConfirmation.dataSources ?? []" :key="source.key">
        <h3 :data-testid="`print-final-check-${source.key}`">
          {{ t('proposal.finalCheck_statementsOnlyFor', { name: printPartName(source.key) }) }}
        </h3>
        <ul>
          <li v-for="statement in source.statements" :key="statement.statementId">
            <div class="fdpg-formatted-text" v-html="localizedText(statement.text, locale)" />
          </li>
        </ul>
      </template>
    </section>
  </template>

  <!-- FDPG-32: the variables chosen from a Method B data dictionary: wave, file version and names, as stored. -->
  <template v-if="waveSelections.length">
    <h2>
      {{ numberAfterSections + (lastConfirmation ? 4 : 3) }}.
      {{ t('proposal.variableSelection_title') }}
    </h2>
    <section
      v-for="selection in waveSelections"
      :key="selection.fileId"
      role="region"
      class="print-region"
      data-testid="print-wave-selection"
    >
      <h3>{{ selectionTitle(selection) }}</h3>
      <p>{{ selection.variables.join(', ') }}</p>
    </section>
  </template>
</template>

<script setup lang="ts">
import type { DefinitionSection, IVirtualWrap } from '@/components/Shared/definition-card.types'
import { applicantSection } from '@/constants/print-structure/applicant-section'
import { biosampleSection } from '@/constants/print-structure/biosample-section'
import type { IDataPrivacyOverview } from '@/constants/print-structure/data-privacy-section'
import { dataPrivacySection } from '@/constants/print-structure/data-privacy-section'
import type { IOverview } from '@/constants/print-structure/overview-section'
import { overviewSection } from '@/constants/print-structure/overview-section'
import { participantSection } from '@/constants/print-structure/participant-section'
import { projectResponsibilitySection } from '@/constants/print-structure/project-responsibility-section'
import { projectUserSection } from '@/constants/print-structure/project-user-section'
import { requestedDataSection } from '@/constants/print-structure/requested-data-section'
import { userProjectSection } from '@/constants/print-structure/user-project-section'
import PrintCard from '@/print-module/components/PrintCard.vue'
import ConfiguredPartSummary from '@/components/configured-form/ConfiguredPartSummary.vue'
import type { ConfiguredSummaryPart, IConfiguredPrintPart } from '@/types/configured-print-part.types'
import { hiddenBasicFieldKeys, withoutHiddenBasicFields, withoutHiddenTerms } from '@/utils/configured-summary.util'
import { useLocationStore } from '@/stores/locations/location.store'
import type { DataPrivacyTextsContentKeys } from '@/types/data-privacy.types'
import type { ILocationKeyLabel } from '@/types/location.types'
import { PlatformIdentifier } from '@/types/platform-identifier.enum'
import { ProposalTypeOfUse } from '@/types/proposal.types'
import type { IProposal } from '@/types/proposal.types'
import type { IWaveSelection } from '@/types/data-dictionary.types'
import { transformForm } from '@/utils/form-transform'
import { getLocaleDateTimeString } from '@/utils/date.util'
import { localizedText } from '@/utils/localized-text.util'
import { handedInVersionLabel } from '@/utils/hand-in-version.util'
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'

class FailedStateError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'FailedStateError'
  }
}

type extendedWindow = typeof window & {
  /** `printConfiguredParts`: sent by the API with a configured application only (review finding B4). */
  data: IProposal & { printConfiguredParts?: IConfiguredPrintPart[] }
  dataPrivacyTexts: any
  dataSources: PlatformIdentifier[]
  locationLookupMap: Record<string, ILocationKeyLabel>
}

const proposalData = ref<IProposal>()
const dataPrivacyTexts = ref<DataPrivacyTextsContentKeys[]>()
const assignedDataSources = ref<PlatformIdentifier[]>()
const locationLookupMap = ref<Record<string, ILocationKeyLabel>>({})
/** B4: the configured parts with their released form versions and answers; empty for MII and DIfE applications. */
const configuredParts = ref<ConfiguredSummaryPart[]>([])
const hiddenBasicFields = computed(() => hiddenBasicFieldKeys(configuredParts.value))

const overviewCards = computed(() =>
  overviewSection.mapping.map((card) => withoutHiddenTerms(card, hiddenBasicFields.value)),
)

const sections = computed<DefinitionSection<IProposal, keyof IProposal>[]>(() =>
  withoutHiddenBasicFields(allSections.value, hiddenBasicFields.value),
)

/** The number of the last section before data privacy; the configured parts come right before it. */
const numberAfterSections = computed(() => getVisibleSections(sections.value).length + configuredParts.value.length)

/** The application holds a configured data source, and so never MII (FDPG-26: never both). */
const isConfiguredApplication = computed(() => (proposalData.value?.configuredDataSources?.length ?? 0) > 0)

/**
 * The data sources the MII-only parts are shown for. A PDF is also made for whoever downloads it, with that
 * person's data sources, and a researcher holds MII; a configured application must still print none of MII's
 * parts, which its wizard never asked (17 December 2026).
 */
const miiRuleDataSources = computed(() => (isConfiguredApplication.value ? [] : assignedDataSources.value))

/** MII's requested data (wizard page 4) is asked only when MII is chosen. */
const requestedData = computed<DefinitionSection<IProposal, 'requestedData'>>(() => ({
  ...requestedDataSection,
  shouldHide: isConfiguredApplication.value,
}))

const allSections = computed<DefinitionSection<IProposal, keyof IProposal>[]>(() => [
  applicantSection(locationLookupMap.value),
  projectResponsibilitySection(locationLookupMap.value),
  projectUserSection,
  participantSection(locationLookupMap.value),
  userProjectSection(
    miiRuleDataSources.value,
    locationLookupMap.value,
    proposalData.value?.selectedDataSources,
    isConfiguredApplication.value,
  ),
  requestedData.value,
  biosampleSection(miiRuleDataSources.value, proposalData.value?.selectedDataSources),
])

const { t, locale } = useI18n()

/** FDPG-6: what the researcher confirmed at the latest hand-in of a configured application. */
const lastConfirmation = computed(() => proposalData.value?.finalCheckConfirmations?.at(-1))
/** FDPG-6: a configured data source's name, as its part above shows it; its key when the part is not there. */
const printPartName = (key: string) => {
  const part = configuredParts.value.find((candidate) => candidate.key === key)
  return localizedText(part?.name, locale.value) || part?.shortName || key
}
/** FDPG-32: every wave selection of the application's configured data source. */
const waveSelections = computed(() =>
  (proposalData.value?.configuredDataSources ?? []).flatMap((part) => part.waveSelections ?? []),
)
/** FDPG-32: "Wave … · File version …", or only the file version for a data source without waves. */
const selectionTitle = (selection: IWaveSelection) => {
  const version = t('proposal.variableSelection_fileVersion', { version: selection.version })
  return selection.wave ? `${t('proposal.variableSelection_wave', { wave: selection.wave })} · ${version}` : version
}

const overview = computed(() => {
  return {
    content: {
      ownerName: proposalData.value?.ownerName,
      ownerEmail: proposalData.value?.owner.email,
      ownerId: proposalData.value?.owner.id,
      submittedAt: proposalData.value?.submittedAt,
      projectAbbreviation: proposalData.value?.projectAbbreviation,
      proposalId: proposalData.value?._id,
      uploads: proposalData.value?.uploads,
      fdpgCheckNotes: proposalData.value?.fdpgCheckNotes,
    },
  } as IVirtualWrap<IOverview>
})

const dataPrivacyOverview = computed(() => {
  const data = dataPrivacyTexts.value ?? []
  if (proposalData.value?.userProject.typeOfUse.dataPrivacyExtra) {
    data.push({
      headline: t('proposal.dataPrivacyExtra'),
      text: proposalData.value?.userProject.typeOfUse.dataPrivacyExtra,
      translation: false,
    })
  }
  return { content: { data } } as IVirtualWrap<IDataPrivacyOverview>
})

const setUp = async () => {
  const data = (window as extendedWindow).data
  dataPrivacyTexts.value = (window as extendedWindow).dataPrivacyTexts
  assignedDataSources.value = (window as extendedWindow).dataSources
  locationLookupMap.value = (window as extendedWindow).locationLookupMap

  if (!data) {
    throw new FailedStateError('No Data')
  } else {
    proposalData.value = transformForm(data) as IProposal
    configuredParts.value = (data.printConfiguredParts ?? []).map((part) => {
      const stored = data.configuredDataSources?.find((candidate) => candidate.key === part.key)
      return { ...part, answers: stored?.answers, variableText: stored?.variableText }
    })
  }
}

const shouldHidePrintCard = (dto: any, hideIfOtherValueIsTruthy?: [string, string]) => {
  if (!hideIfOtherValueIsTruthy) {
    return false
  }

  const [parentKey, secondLevelKey] = hideIfOtherValueIsTruthy

  if (Array.isArray(dto?.[parentKey]?.[secondLevelKey])) {
    return dto?.[parentKey]?.[secondLevelKey].length
  } else {
    return dto?.[parentKey]?.[secondLevelKey]
  }
}

function getVisibleSections(sections: any[]) {
  return sections.filter((section) => {
    if (section.shouldHide) {
      return false
    }
    // Special case for biosample section
    if (section.key === 'userProject' && section.sectionLabel === 'proposal.selectedBioSamples') {
      return shouldShowBiosampleSection(proposalData.value)
    }

    return true
  })
}

function getVisibleCards(cards: any, dto: any) {
  return cards.filter((card: any) => {
    if (shouldHidePrintCard(dto, card.hideIfOtherValueIsTruthy) || card.shouldHide) {
      return false
    }
    if (card.loopOn) {
      const loopData = dto[card.key]?.[card.loopOn]
      return Array.isArray(loopData) && loopData.length > 0
    }
    return true
  })
}

function getVisibleItems(items: any[], card: any) {
  return items
}

const shouldShowBiosampleSection = (proposal?: IProposal): boolean => {
  if (!proposal) {
    return false
  }

  const typeOfUse = proposal.userProject?.typeOfUse?.usage
  if (!typeOfUse || !typeOfUse.includes(ProposalTypeOfUse.Biosample)) {
    return false
  }

  return true
}

onMounted(async () => await setUp())
</script>
