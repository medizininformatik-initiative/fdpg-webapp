<template>
  <!-- FDPG-32: what the file says about one variable. Its texts are shown as they are, never translated. -->
  <dl class="variable-details">
    <template v-if="variable.description">
      <dt>{{ t('proposal.variableSelection_description') }}</dt>
      <dd>{{ variable.description }}</dd>
    </template>
    <template v-if="variable.type">
      <dt>{{ t('proposal.variableSelection_type') }}</dt>
      <dd>
        <code>{{ variable.type }}</code>
        <template v-if="variable.categoriesOrdered !== undefined">
          ·
          {{
            t(variable.categoriesOrdered ? 'proposal.variableSelection_ordinal' : 'proposal.variableSelection_nominal')
          }}
        </template>
      </dd>
    </template>
    <template v-if="variable.categories?.length">
      <dt>{{ t('proposal.variableSelection_answers') }}</dt>
      <dd>
        <ul class="variable-details__list">
          <li v-for="(category, index) in variable.categories" :key="index">
            <code>{{ showValue(category.value) }}</code> {{ category.label }}
          </li>
        </ul>
      </dd>
    </template>
    <template v-if="variable.minimum !== undefined || variable.maximum !== undefined">
      <dt>{{ t('proposal.variableSelection_range') }}</dt>
      <dd>{{ showValue(variable.minimum) || '…' }} – {{ showValue(variable.maximum) || '…' }}</dd>
    </template>
    <template v-if="variable.missingValues?.length">
      <dt>{{ t('proposal.variableSelection_missingValues') }}</dt>
      <dd>
        <ul class="variable-details__list">
          <li v-for="(missing, index) in variable.missingValues" :key="index">
            <template v-if="isLabelled(missing)">
              <code>{{ showValue(missing.value) }}</code> {{ missing.label }}
            </template>
            <code v-else>{{ showValue(missing) === '' ? '""' : showValue(missing) }}</code>
          </li>
        </ul>
      </dd>
    </template>
    <template v-if="variable.instrument">
      <dt>{{ t('proposal.variableSelection_instrument') }}</dt>
      <dd>{{ variable.instrument }}</dd>
    </template>
  </dl>
</template>

<script setup lang="ts">
import type { IDictionaryVariable } from '@/types/data-dictionary.types'
import { showValue } from '@/utils/wave-variable-list.util'
import { useI18n } from 'vue-i18n'

defineProps<{ variable: IDictionaryVariable }>()

const { t } = useI18n()

/** A missing value given as a `{ value, label }` pair, the second form Frictionless v2 allows. */
const isLabelled = (missing: unknown): missing is { value: unknown; label?: string } =>
  typeof missing === 'object' && missing !== null && 'value' in missing
</script>

<style lang="scss" scoped>
.variable-details {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 4px 16px;
  margin: 0;
  font-size: 14px;

  dt {
    font-weight: 700;
  }

  dd {
    margin: 0;
  }

  code {
    font-family: monospace;
  }

  &__list {
    list-style: none;
    padding: 0;
    margin: 0;
  }
}
</style>
