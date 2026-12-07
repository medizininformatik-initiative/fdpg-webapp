<template>
  <div class="data-source-admin-home" v-loading="isLoading">
    <div class="header">
      <div class="lead">
        <h2 class="title">{{ t('sidebar.myDataSource') }}</h2>
      </div>
      <div v-if="keys.length > 0" class="switch" data-testid="data-source-switch">
        <span class="switch__label">{{ t('general.dataSource') }}</span>
        <el-select
          v-if="keys.length > 1"
          :model-value="selectedKey"
          :aria-label="t('general.dataSourceYouWorkOn')"
          class="switch__select"
          @update:model-value="selectKey"
        >
          <el-option v-for="key in keys" :key="key" :label="key" :value="key" />
        </el-select>
        <strong v-else class="switch__single">{{ selectedKey }}</strong>
      </div>
    </div>

    <el-empty
      v-if="!isLoading && loadFailed"
      data-testid="data-source-admin-load-failed"
      :description="t('general.errorFetchingData')"
    />
    <el-empty
      v-else-if="!isLoading && !selectedKey"
      data-testid="data-source-admin-no-access"
      :description="t('dashboard.noDataSourceAccessTitle')"
    >
      <p class="hint">{{ t('dashboard.noDataSourceAccessText') }}</p>
    </el-empty>
  </div>
</template>

<script setup lang="ts">
import useNotifications from '@/composables/use-notifications'
import { DataSourceConfigService } from '@/services/data-source-config/data-source-config.service'
import axios from 'axios'
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const SELECTED_KEY_STORAGE = 'dataSourceAdminKey'

const { t } = useI18n()
const { showErrorMessage } = useNotifications()
const service = new DataSourceConfigService()

const keys = ref<string[]>([])
const selectedKey = ref<string | undefined>(undefined)
const isLoading = ref(false)
// The API could not be asked (network, server error). Distinct from "no data source": nothing is
// known about the account's access, so the remembered choice is kept.
const loadFailed = ref(false)

const failLoading = () => {
  loadFailed.value = true
  showErrorMessage(t('general.errorFetchingData'))
}

const selectKey = async (key: string) => {
  isLoading.value = true
  try {
    const opened = await service.getOne(key)
    selectedKey.value = opened.key
    localStorage.setItem(SELECTED_KEY_STORAGE, opened.key)
  } catch (error) {
    selectedKey.value = undefined
    if (axios.isAxiosError(error) && error.response?.status === 403) {
      // The key is no longer assigned to the account.
      localStorage.removeItem(SELECTED_KEY_STORAGE)
    } else {
      failLoading()
    }
  } finally {
    isLoading.value = false
  }
}

onMounted(async () => {
  isLoading.value = true
  try {
    keys.value = (await service.getMine()).map((item) => item.key)
  } catch {
    keys.value = []
    failLoading()
    return
  } finally {
    isLoading.value = false
  }

  if (keys.value.length === 0) {
    localStorage.removeItem(SELECTED_KEY_STORAGE)
    return
  }
  const remembered = localStorage.getItem(SELECTED_KEY_STORAGE)
  await selectKey(remembered && keys.value.includes(remembered) ? remembered : keys.value[0])
})
</script>

<style lang="scss" scoped>
.data-source-admin-home {
  .header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16px;
    margin-bottom: 24px;

    .lead .title {
      font-size: 32px;
      margin-top: 0;
      margin-bottom: 3px;
    }
  }

  .switch {
    display: flex;
    align-items: center;
    gap: 8px;

    &__select {
      width: 260px;
    }
  }

  .hint {
    max-width: 560px;
    margin: 0 auto;
  }
}
</style>
