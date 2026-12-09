<template>
  <div class="configured-step-part" :data-testid="`configured-step-part-${step}`" :data-step="step">
    <!-- Filled by the form track (FDPG-7, FDPG-9, FDPG-10), with the tab component of PHASE1-RULES decision 9. -->
  </div>
</template>

<script setup lang="ts">
/**
 * The configured data source's part of one wizard page (Phase 1). NewPage.vue renders this component only
 * for an application that holds a configured data source, so MII and DIfE applications never see it.
 * Keep a single root element: NewPage.vue uses v-show on it.
 */
import type { CreatPrposalSteps } from '@/types/create-proposal-steps.enum'
import type { IProposal } from '@/types/proposal.types'

defineProps<{
  step: CreatPrposalSteps
  reviewMode?: boolean
}>()

/** The application the part belongs to; the part writes its answers into `configuredDataSources`. */
defineModel<IProposal>({ required: true })
</script>
