<template>
  <!-- Page-3 settings. Prototype #/ds/variables. Each part shows itself only for its own variable method. -->
  <div class="data-source-admin-variables fdpg-input-frame" data-testid="data-source-admin-variables">
    <h2 class="title">{{ t('sidebar.variables') }}</h2>
    <ConfigTemplateVersions />
    <DataDictionaryWaveFiles />
    <VariablesFreeTextSettings />
  </div>
</template>

<script setup lang="ts">
import ConfigTemplateVersions from '@/components/config-template/ConfigTemplateVersions.vue'
import VariablesFreeTextSettings from '@/components/config-template/VariablesFreeTextSettings.vue'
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
