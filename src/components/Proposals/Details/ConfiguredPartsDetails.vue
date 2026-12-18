<template>
  <!--
    The configured data sources' parts on the application details, read-only, one tab per data source (PHASE1-RULES
    decision 9, TMF row T-16). An application without a configured data source (MII, DIfE) shows nothing, so its
    details page looks exactly as today.
  -->
  <div v-if="parts.length" class="section configured-parts-details" data-testid="configured-parts-details">
    <ConfiguredPartsTabbed :parts="parts" id-prefix="configured-details" title-class="section-title">
      <template #extra="{ part }">
        <WaveSelectionSummary
          v-if="waveSelectionsOf(part.key)"
          :data-source-key="part.key"
          :selections="waveSelectionsOf(part.key) ?? []"
        />
      </template>
    </ConfiguredPartsTabbed>
  </div>
</template>

<script setup lang="ts">
/**
 * Who sees which part follows the prototype's access model (`mockups/kit/core.js`, `partsVisibleTo`): the researcher
 * and the FDPG office see every part; a DataSource Member sees the parts of the data sources assigned to them.
 * The details pages of MII's sites (DIZ, UAC) and of the data management office show no configured part.
 */
import ConfiguredPartsTabbed from '@/components/configured-form/ConfiguredPartsTabbed.vue'
import { loadConfiguredSummaryParts } from '@/components/configured-form/configured-summary-parts'
import WaveSelectionSummary from '@/components/data-dictionary/WaveSelectionSummary.vue'
import { useAuthStore } from '@/stores/auth/auth.store'
import { useProposalStore } from '@/stores/proposal/proposal.store'
import type { ConfiguredSummaryPart } from '@/types/configured-print-part.types'
import { Role } from '@/types/oidc.types'
import { computed, ref, watch } from 'vue'

const proposalStore = useProposalStore()
const authStore = useAuthStore()

const parts = ref<ConfiguredSummaryPart[]>([])

const visibleParts = computed(() => {
  const all = proposalStore.currentProposal?.configuredDataSources ?? []
  if (authStore.singleKnownRole !== Role.DataSourceMember) {
    return all
  }
  const assigned = new Set<string>(authStore.assignedDataSources ?? [])
  return all.filter((part) => assigned.has(part.key))
})

const waveSelectionsOf = (key: string) => visibleParts.value.find((part) => part.key === key)?.waveSelections

// A request that fails leaves the part's fields out; the summary then says the part could not be shown.
let loading = 0
watch(
  () => [proposalStore.currentProposal?._id, visibleParts.value] as const,
  async ([proposalId, shown]) => {
    const request = ++loading
    const loaded = proposalId && shown.length ? await loadConfiguredSummaryParts(proposalId, shown) : []
    if (request === loading) {
      parts.value = loaded
    }
  },
  { immediate: true },
)
</script>
