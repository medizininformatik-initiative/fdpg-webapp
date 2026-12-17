<template>
  <!-- FDPG-57: Admin's "Change data holders and people" of one data source (prototype #/admin/registry/:key/holders).
    The same component as the DataSourceAdmin's page: Admin can make the same changes (TMF, 4 December 2026). -->
  <div class="admin-registry-holders fdpg-input-frame" data-testid="admin-registry-holders">
    <router-link
      class="back"
      :to="{ name: RouteName.AdminRegistryDetail, params: { key: dataSourceKey } }"
      data-testid="registry-holders-back"
    >
      {{ t('admin.dsHolders_backToDataSource', { key: dataSourceKey }) }}
    </router-link>
    <DataSourceHolderManager :data-source-key="dataSourceKey" />
  </div>
</template>

<script setup lang="ts">
import DataSourceHolderManager from '@/components/data-holder/DataSourceHolderManager.vue'
import { RouteName } from '@/types/route-name.enum'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'

const { t } = useI18n()
// The route passes the data source's key as the prop `key`, which Vue reserves; read it from the route.
const route = useRoute()
const dataSourceKey = computed(() => String(route.params.key ?? ''))
</script>

<style lang="scss" scoped>
.admin-registry-holders .back {
  display: inline-block;
  margin-bottom: 12px;
}
</style>
