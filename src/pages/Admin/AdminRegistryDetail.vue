<template>
  <!-- F1 and FDPG-26: one data source and "Before researchers see it". Prototype #/admin/registry/:key.
    Placeholder from the Phase 1 skeleton. -->
  <div class="admin-registry-detail" data-testid="admin-registry-detail">
    <h2 class="title">{{ t('sidebar.registry') }} · {{ dataSourceKey }}</h2>
    <el-empty :description="t('general.notBuiltYet')" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'

const { t } = useI18n()

// The route passes the data source's key as the prop `key`, which Vue reserves; read it from the route.
const route = useRoute()
const dataSourceKey = computed(() => String(route.params.key ?? ''))
</script>

<style lang="scss" scoped>
.admin-registry-detail .title {
  font-size: 32px;
  margin-top: 0;
  margin-bottom: 24px;
}
</style>
