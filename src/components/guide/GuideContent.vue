<template>
  <!-- FDPG-6: the guide page's blocks. The API cleans the formatted text before storing it. -->
  <div class="guide-content" data-testid="guide-content">
    <template v-for="(block, index) in blocks" :key="index">
      <h3 v-if="block.type === GuideBlockType.Heading" class="guide-content__heading">{{ text(block.text) }}</h3>
      <ul v-else-if="block.type === GuideBlockType.List" class="guide-content__list">
        <li v-for="(item, itemIndex) in block.items ?? []" :key="itemIndex">{{ text(item) }}</li>
      </ul>
      <figure v-else-if="block.type === GuideBlockType.Image" class="guide-content__image">
        <FdpgTextImage
          v-if="block.imageId"
          :image-id="block.imageId"
          :load="loadImage"
          :alt="localizedText(block.alt, props.language ?? locale)"
        />
      </figure>
      <div v-else-if="block.type === GuideBlockType.Note" class="guide-content__note" role="note">
        <el-icon class="guide-content__note-icon" aria-hidden="true"><InfoFilled /></el-icon>
        <div class="fdpg-formatted-text" v-html="text(block.text)" />
      </div>
      <div v-else class="guide-content__text fdpg-formatted-text" v-html="text(block.text)" />
    </template>
  </div>
</template>

<script setup lang="ts">
import FdpgTextImage from '@/components/text-image/FdpgTextImage.vue'
import { GuideService } from '@/services/guide/guide.service'
import { GuideBlockType, type IGuideBlock } from '@/types/guide.types'
import type { ILocalizedText } from '@/types/data-source-config.types'
import { localizedText } from '@/utils/localized-text.util'
import { InfoFilled } from '@element-plus/icons-vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{
  blocks: IGuideBlock[]
  /** The language to show; the screen's language when empty. Admin's preview sets it. */
  language?: string
  /** Fetches a picture; the shared guide's route when empty. A data source's notes have their own (FDPG-6). */
  imageLoader?: (imageId: string) => Promise<Blob>
}>()

const { locale } = useI18n()
const guideService = new GuideService()
/** Admin reads the draft's pictures too; every other role only those of the released version. */
const loadImage = (imageId: string) => (props.imageLoader ? props.imageLoader(imageId) : guideService.getImage(imageId))

/** A missing language shows the other one. */
const text = (value: ILocalizedText | undefined) => localizedText(value, props.language ?? locale.value)
</script>

<style lang="scss" scoped>
@use '@/assets/sass/variable' as *;

.guide-content {
  &__heading {
    margin: 20px 0 8px;

    &:first-child {
      margin-top: 0;
    }
  }

  &__list {
    margin: 8px 0;
    padding-left: 24px;
  }

  &__text {
    margin: 8px 0;
  }

  // FDPG-6: a picture is never wider than the column.
  &__image {
    margin: 12px 0;
    max-width: 100%;
  }

  &__note {
    display: flex;
    gap: 10px;
    margin: 12px 0;
    padding: 12px 16px;
    border-left: 4px solid $blue;
    background-color: $blue-5;
    border-radius: 4px;
  }

  &__note-icon {
    flex: none;
    margin-top: 3px;
    color: $blue;
  }
}
</style>
