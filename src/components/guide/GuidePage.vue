<template>
  <!-- FDPG-6: page 2 of an application to a configured data source. The wizard skips it while no guide is released. -->
  <section class="guide-page" data-testid="guide-page">
    <h2 class="guide-page__title">{{ t('sidebar.Guide') }}</h2>
    <p class="guide-page__lead">{{ t('proposal.guide.lead') }}</p>
    <div class="guide-page__card">
      <GuideContent :blocks="guide.blocks" />
      <p class="guide-page__version" data-testid="guide-version">
        {{
          guide.releasedAt
            ? t('proposal.guide.versionReleasedOn', {
                version: guide.version,
                date: getLocaleDateString(guide.releasedAt),
              })
            : t('proposal.guide.version', { version: guide.version })
        }}
      </p>
    </div>
  </section>
</template>

<script setup lang="ts">
import GuideContent from '@/components/guide/GuideContent.vue'
import type { IGuideVersion } from '@/types/guide.types'
import { getLocaleDateString } from '@/utils/date.util'
import { useI18n } from 'vue-i18n'

defineProps<{ guide: IGuideVersion }>()

const { t } = useI18n()
</script>

<style lang="scss" scoped>
@use '@/assets/sass/variable' as *;

.guide-page {
  &__title {
    margin: 0 0 4px;
  }

  &__lead {
    margin: 0 0 16px;
  }

  &__card {
    padding: 20px 24px;
    border: 1px solid $gray-500;
    border-radius: 6px;
    background-color: $white;
  }

  &__version {
    margin: 16px 0 0;
    font-size: 13px;
    color: $gray-800;
  }
}
</style>
