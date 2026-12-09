<template>
  <!-- Minimal release: what waits, oldest first. Prototype #/admin/releases. Placeholder from the Phase 1 skeleton. -->
  <div class="admin-releases" data-testid="admin-releases">
    <h2 class="title">{{ t('sidebar.releases') }}</h2>
    <el-empty :description="t('general.notBuiltYet')" />
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<style lang="scss" scoped>
.admin-releases .title {
  font-size: 32px;
  margin-top: 0;
  margin-bottom: 24px;
}
</style>
