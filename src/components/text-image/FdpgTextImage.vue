<template>
  <!-- FDPG-6, FDPG-28: a picture of the guide or the guidance, fetched with the user's token and shown through an
       object URL. It is never wider than its column. -->
  <span class="fdpg-text-image" data-testid="text-image">
    <img v-if="url" :src="url" :alt="alt" class="fdpg-text-image__img" />
    <span v-else-if="failed" class="fdpg-text-image__failed" role="img" :aria-label="alt">
      {{ t('textImage.notLoaded') }}<template v-if="alt"> ({{ alt }})</template>
    </span>
    <span v-else class="fdpg-text-image__loading" role="img" :aria-label="alt" />
  </span>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{
  /** The picture's id; a change loads the new picture. */
  imageId: string
  /** Fetches the picture. */
  load: (imageId: string) => Promise<Blob>
  /** The alternative text in the language shown. */
  alt: string
}>()

const { t } = useI18n()
const url = ref<string>()
const failed = ref(false)
let loadCount = 0

const release = () => {
  if (url.value) {
    URL.revokeObjectURL(url.value)
    url.value = undefined
  }
}

const fetchImage = async () => {
  const thisLoad = ++loadCount
  release()
  failed.value = false
  try {
    const blob = await props.load(props.imageId)
    // A newer picture was asked for while this one loaded, or the component is gone.
    if (thisLoad !== loadCount) {
      return
    }
    url.value = URL.createObjectURL(blob)
  } catch (error) {
    if (thisLoad === loadCount) {
      console.warn(error)
      failed.value = true
    }
  }
}

watch(() => props.imageId, fetchImage, { immediate: true })

onBeforeUnmount(() => {
  loadCount++
  release()
})
</script>

<style lang="scss" scoped>
@use '@/assets/sass/variable' as *;

.fdpg-text-image {
  display: block;
  max-width: 100%;

  &__img {
    display: block;
    max-width: 100%;
    height: auto;
  }

  &__loading {
    display: block;
    width: 100%;
    max-width: 320px;
    height: 120px;
    background-color: $gray-500;
    opacity: 0.3;
    border-radius: 4px;
  }

  &__failed {
    display: block;
    padding: 12px;
    border: 1px dashed $gray-500;
    color: $gray-800;
    font-size: 13px;
  }
}
</style>
