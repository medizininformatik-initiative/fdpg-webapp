<template>
  <!-- F1: create a data source from a Hub record or by hand. Prototype #/admin/registry/new. Placeholder from the Phase 1 skeleton. -->
  <div class="admin-registry-new" data-testid="admin-registry-new">
    <h2 class="title">{{ t('admin.newDataSource') }}</h2>
    <el-empty :description="t('general.notBuiltYet')" />
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<style lang="scss" scoped>
.admin-registry-new .title {
  font-size: 32px;
  margin-top: 0;
  margin-bottom: 24px;
}
</style>
