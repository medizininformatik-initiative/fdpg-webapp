<template>
  <!-- FDPG-13 (lean): the form editor. Prototype #/ds/form. Placeholder from the Phase 1 skeleton. -->
  <div class="data-source-admin-form" data-testid="data-source-admin-form">
    <h2 class="title">{{ t('sidebar.formEditor') }}</h2>
    <el-empty :description="t('general.notBuiltYet')" />
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<style lang="scss" scoped>
.data-source-admin-form .title {
  font-size: 32px;
  margin-top: 0;
  margin-bottom: 24px;
}
</style>
