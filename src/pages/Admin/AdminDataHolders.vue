<template>
  <!-- F1: the shared list of data holders. Prototype #/admin/holders. Placeholder from the Phase 1 skeleton. -->
  <div class="admin-data-holders" data-testid="admin-data-holders">
    <h2 class="title">{{ t('sidebar.dataHolders') }}</h2>
    <el-empty :description="t('general.notBuiltYet')" />
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<style lang="scss" scoped>
.admin-data-holders .title {
  font-size: 32px;
  margin-top: 0;
  margin-bottom: 24px;
}
</style>
