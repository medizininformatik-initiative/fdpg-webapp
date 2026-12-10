<template>
  <!-- FDPG-28 and the Method C slice: page-3 settings. Prototype #/ds/variables. Placeholder from the Phase 1 skeleton. -->
  <div class="data-source-admin-variables" data-testid="data-source-admin-variables">
    <h2 class="title">{{ t('sidebar.variables') }}</h2>
    <el-empty :description="t('general.notBuiltYet')" />
    <DataDictionaryWaveFiles />
  </div>
</template>

<script setup lang="ts">
import DataDictionaryWaveFiles from '@/components/data-dictionary/DataDictionaryWaveFiles.vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<style lang="scss" scoped>
.data-source-admin-variables .title {
  font-size: 32px;
  margin-top: 0;
  margin-bottom: 24px;
}
</style>
