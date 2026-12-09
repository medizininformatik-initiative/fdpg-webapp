<template>
  <!-- Minimal release: review one request, "Release" or "Send back". Prototype #/admin/releases/:id. Placeholder from the Phase 1 skeleton. -->
  <div class="admin-release-detail" data-testid="admin-release-detail">
    <h2 class="title">{{ t('admin.releaseReview') }}</h2>
    <el-empty :description="t('general.notBuiltYet')" />
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

defineProps<{
  /** Id of the release request. */
  id: string
}>()
</script>

<style lang="scss" scoped>
.admin-release-detail .title {
  font-size: 32px;
  margin-top: 0;
  margin-bottom: 24px;
}
</style>
