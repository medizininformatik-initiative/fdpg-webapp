<template>
  <!-- F1: synchronise and approve Health Study Hub records. Prototype #/admin/hub. Placeholder from the Phase 1 skeleton. -->
  <div class="admin-records" data-testid="admin-records">
    <h2 class="title">{{ t('sidebar.records') }}</h2>
    <el-empty :description="t('general.notBuiltYet')" />
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<style lang="scss" scoped>
.admin-records .title {
  font-size: 32px;
  margin-top: 0;
  margin-bottom: 24px;
}
</style>
