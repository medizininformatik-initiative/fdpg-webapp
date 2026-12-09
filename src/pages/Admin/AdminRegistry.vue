<template>
  <!-- F1: every configured data source with its status. Prototype #/admin/registry. Placeholder from the Phase 1 skeleton. -->
  <div class="admin-registry" data-testid="admin-registry">
    <h2 class="title">{{ t('sidebar.registry') }}</h2>
    <el-empty :description="t('general.notBuiltYet')" />
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<style lang="scss" scoped>
.admin-registry .title {
  font-size: 32px;
  margin-top: 0;
  margin-bottom: 24px;
}
</style>
