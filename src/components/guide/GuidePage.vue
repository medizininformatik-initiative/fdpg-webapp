<template>
  <!-- FDPG-6: page 2 of an application to a configured data source: the shared guide, kept by Admin, then the notes of
       each chosen data source in its own tab, which shows whether the researcher has opened it (prototype #/app, page
       2). The wizard skips the page while there is neither a released guide nor a note. -->
  <section class="guide-page" data-testid="guide-page">
    <h2 class="guide-page__title">{{ t('sidebar.Guide') }}</h2>
    <p class="guide-page__lead">{{ t('proposal.guide_lead') }}</p>
    <div v-if="guide?.blocks.length" class="guide-page__card" data-testid="guide-shared">
      <GuideContent :blocks="guide.blocks" />
      <p class="guide-page__version" data-testid="guide-version">
        {{
          guide.releasedAt
            ? t('proposal.guide_versionReleasedOn', {
                version: guide.version,
                date: getLocaleDateString(guide.releasedAt),
              })
            : t('proposal.guide_version', { version: guide.version })
        }}
      </p>
    </div>

    <template v-if="dataSources.length">
      <h3 class="guide-page__notes-title">{{ t('proposal.guide_notesTitle') }}</h3>
      <el-tabs v-model="activeKey" class="guide-page__tabs" data-testid="guide-notes-tabs">
        <el-tab-pane v-for="source in dataSources" :key="source.key" :name="source.key">
          <template #label>
            <span class="guide-page__tab-label" :data-testid="`guide-notes-tab-${source.key}`">
              {{ source.label }}
              <el-tag
                size="small"
                :type="openedKeys.includes(source.key) ? 'success' : 'info'"
                :data-testid="`guide-notes-state-${source.key}`"
              >
                {{
                  openedKeys.includes(source.key) ? t('proposal.guide_notesOpened') : t('proposal.guide_notesNotOpened')
                }}
              </el-tag>
            </span>
          </template>
          <div class="guide-page__card" :data-testid="`guide-notes-${source.key}`">
            <GuideContent
              v-if="source.notes.length"
              :blocks="source.notes"
              :image-loader="(imageId: string) => loadNotesImage(source, imageId)"
            />
            <p v-else class="guide-page__none">{{ t('proposal.guide_noNotes', { name: source.label }) }}</p>
            <p v-if="source.formVersion" class="guide-page__version">
              {{ t('proposal.guide_formVersion', { version: source.formVersion }) }}
            </p>
          </div>
        </el-tab-pane>
      </el-tabs>
    </template>
  </section>
</template>

<script setup lang="ts">
import GuideContent from '@/components/guide/GuideContent.vue'
import { FormDefinitionService } from '@/services/form-definition/form-definition.service'
import type { IDataSourceGuideTexts, IGuideVersion } from '@/types/guide.types'
import { getLocaleDateString } from '@/utils/date.util'
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

const props = withDefaults(
  defineProps<{
    /** The released shared guide; empty while none is released. */
    guide?: IGuideVersion
    /** The chosen data sources, each with the notes of the form version the application holds (FDPG-6). */
    dataSources?: IDataSourceGuideTexts[]
    /** The data sources whose tab the researcher has opened; stored with the application. */
    openedKeys?: string[]
    /** True while the page is shown: only then does the tab on view count as opened. */
    active?: boolean
    /** Fetches a picture of a data source's notes; a released version's route when empty. The preview sets it. */
    notesImageLoader?: (source: IDataSourceGuideTexts, imageId: string) => Promise<Blob>
  }>(),
  { guide: undefined, dataSources: () => [], openedKeys: () => [], active: false, notesImageLoader: undefined },
)
const emit = defineEmits<{ opened: [key: string] }>()

const { t } = useI18n()
const formDefinitionService = new FormDefinitionService()

const activeKey = ref<string>(props.dataSources[0]?.key ?? '')
watch(
  () => props.dataSources.map((source) => source.key),
  (keys) => {
    if (!keys.includes(activeKey.value)) {
      activeKey.value = keys[0] ?? ''
    }
  },
)

const loadNotesImage = (source: IDataSourceGuideTexts, imageId: string) =>
  props.notesImageLoader
    ? props.notesImageLoader(source, imageId)
    : formDefinitionService.getReleasedNotesImage(source.key, source.formVersion, imageId)

// A tab counts as opened once the researcher has seen it on this page.
watch(
  [() => props.active, activeKey],
  ([active, key]) => {
    if (active && key && !props.openedKeys.includes(key)) {
      emit('opened', key)
    }
  },
  { immediate: true },
)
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

  &__notes-title {
    margin: 24px 0 8px;
  }

  &__tab-label {
    display: inline-flex;
    gap: 8px;
    align-items: center;
  }

  &__none {
    margin: 0;
    color: $gray-800;
  }
}
</style>
