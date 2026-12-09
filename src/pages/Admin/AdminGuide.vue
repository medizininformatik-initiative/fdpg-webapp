<template>
  <!-- FDPG-6 (reduced): the guide page and the final-check statements. Prototype #/admin/guide. Placeholder from the Phase 1 skeleton. -->
  <div class="admin-guide" data-testid="admin-guide">
    <h2 class="title">{{ t('sidebar.guidePage') }}</h2>
    <el-empty :description="t('general.notBuiltYet')" />
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<style lang="scss" scoped>
.admin-guide .title {
  font-size: 32px;
  margin-top: 0;
  margin-bottom: 24px;
}
</style>
