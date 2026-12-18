<template>
  <!-- FDPG-6: page 9 of an application to a configured data source. "Submit application" sits in the wizard's row. -->
  <section class="final-check" data-testid="final-check-page">
    <h2 class="final-check__title">{{ t('sidebar.FinalCheck') }}</h2>
    <p class="final-check__lead">{{ t('proposal.finalCheck_lead') }}</p>

    <div class="final-check__columns">
      <div class="final-check__main">
        <h3>{{ t('proposal.finalCheck_statusTitle') }}</h3>
        <table class="final-check__status" data-testid="final-check-status">
          <thead>
            <tr>
              <th>{{ t('proposal.finalCheck_part') }}</th>
              <th>{{ t('proposal.finalCheck_status') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="part in parts" :key="part.key" :data-testid="`final-check-part-${part.key}`">
              <td class="final-check__part">{{ part.label }}</td>
              <td>
                <span v-if="!part.missing.length" class="final-check__state is-complete">
                  <el-icon aria-hidden="true"><CircleCheckFilled /></el-icon>
                  {{ t('proposal.finalCheck_complete') }}
                </span>
                <template v-else>
                  <span class="final-check__state is-missing">
                    <el-icon aria-hidden="true"><WarningFilled /></el-icon>
                    {{ t('proposal.finalCheck_answersMissing', { count: part.missing.length }) }}
                  </span>
                  <ul class="final-check__missing">
                    <!-- The question first, then the page it is on (17 December 2026: no leading colon). -->
                    <li v-for="answer in part.missing" :key="answer.prop">
                      <span>{{ answer.label }}</span
                      >{{ ' ('
                      }}<el-link
                        type="primary"
                        :data-testid="`final-check-missing-${answer.prop}`"
                        @click="emit('goToAnswer', answer)"
                      >
                        {{ t('proposal.finalCheck_pageNumber', { page: pageNumberOf(answer.step) }) }} ·
                        {{ t(stepTitleKey(answer.step)) }} </el-link
                      >{{ ')' }}
                    </li>
                  </ul>
                </template>
              </td>
            </tr>
          </tbody>
        </table>

        <h3>{{ t('proposal.finalCheck_statementsTitle') }}</h3>
        <!-- A handed-in application shows what the researcher confirmed, with the texts as they were then. -->
        <template v-if="disabled && confirmation">
          <p class="final-check__hint" data-testid="final-check-confirmed">
            {{
              t('proposal.finalCheck_confirmedAt', {
                version: handedInVersionLabel(confirmation.proposalVersion),
                date: getLocaleDateTimeString(confirmation.confirmedAt),
              })
            }}
          </p>
          <!-- FDPG-6: the shared statements, then each data source's, as they were worded at the hand-in. -->
          <div
            v-for="group in confirmedGroups"
            :key="group.key"
            class="final-check__group"
            :data-testid="`final-check-confirmed-${group.key}`"
          >
            <h4 v-if="confirmedGroups.length > 1" class="final-check__group-title">{{ group.title }}</h4>
            <div v-for="statement in group.statements" :key="statement.statementId" class="final-check__statement">
              <el-icon class="final-check__confirmed-icon" :aria-label="t('proposal.finalCheck_confirmed')">
                <CircleCheckFilled />
              </el-icon>
              <div class="final-check__statement-text is-read-only fdpg-formatted-text" v-html="text(statement.text)" />
            </div>
          </div>
        </template>
        <template v-else-if="statementGroups.length">
          <p class="final-check__hint">{{ t('proposal.finalCheck_statementsHint') }}</p>
          <!-- FDPG-6: the statements for all applications, then those of each chosen data source. -->
          <div
            v-for="group in statementGroups"
            :key="group.key"
            class="final-check__group"
            :data-testid="`final-check-statements-${group.key}`"
          >
            <h4 v-if="statementGroups.length > 1" class="final-check__group-title">{{ group.title }}</h4>
            <div
              v-for="statement in group.statements"
              :key="statement.statementId"
              class="final-check__statement"
              :data-testid="`final-check-statement-${statement.statementId}`"
            >
              <el-checkbox
                :model-value="confirmedStatementIds.includes(statement.statementId)"
                :disabled="disabled"
                :aria-label="plainTextOf(text(statement.text))"
                @change="(checked) => toggle(statement.statementId, !!checked)"
              />
              <!-- A click on the text ticks the box too, but a link in it only opens the link. -->
              <div
                class="final-check__statement-text fdpg-formatted-text"
                @click="onStatementTextClick($event, statement.statementId)"
                v-html="text(statement.text)"
              />
            </div>
          </div>
        </template>
        <p v-else class="final-check__hint" data-testid="final-check-no-statements">
          {{ t('proposal.finalCheck_noStatements') }}
        </p>
      </div>

      <aside class="final-check__aside">
        <div v-if="!disabled" class="final-check__box">
          <div class="final-check__box-label">{{ t('proposal.finalCheck_yourVersion') }}</div>
          {{ t('proposal.finalCheck_handInCreatesVersion', { version: nextVersion }) }}
        </div>
        <div class="final-check__box">
          <div class="final-check__box-label">{{ t('proposal.finalCheck_checkPdf') }}</div>
          <p class="final-check__box-text">{{ t('proposal.finalCheck_checkPdfHint') }}</p>
          <el-button
            :loading="isDownloadLoading"
            :disabled="!canDownload"
            data-testid="final-check-pdf"
            @click="emit('exportPdf')"
          >
            {{ t('proposal.finalCheck_downloadPdf') }}
          </el-button>
        </div>
      </aside>
    </div>
  </section>
</template>

<script setup lang="ts">
import { CreatPrposalSteps } from '@/types/create-proposal-steps.enum'
import type { ILocalizedText } from '@/types/data-source-config.types'
import type { IFinalCheckConfirmation } from '@/types/proposal.types'
import type {
  IDataSourceGuideTexts,
  IFinalCheckMissingAnswer,
  IFinalCheckPart,
  IGuideVersion,
} from '@/types/guide.types'
import { plainTextOf } from '@/utils/final-check.util'
import { handedInVersionLabel } from '@/utils/hand-in-version.util'
import { computed } from 'vue'
import { getLocaleDateTimeString } from '@/utils/date.util'
import { localizedText } from '@/utils/localized-text.util'
import { CircleCheckFilled, WarningFilled } from '@element-plus/icons-vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{
  /** The released guide version whose statements are shown; empty while none is released. */
  guide?: IGuideVersion
  parts: IFinalCheckPart[]
  /** The wizard's steps in page order, to number the pages as the sidebar does. */
  steps: CreatPrposalSteps[]
  /** The version the hand-in creates, as shown: "0.1" for the first hand-in of a configured application (FDPG-6). */
  nextVersion: number | string
  /** The chosen data sources with the statements of the form version the application holds (FDPG-6). */
  dataSources?: IDataSourceGuideTexts[]
  /** Read-only, for example a handed-in application. */
  disabled?: boolean
  /** The latest hand-in's confirmation, shown instead of the boxes while read-only. */
  confirmation?: IFinalCheckConfirmation
  canDownload: boolean
  isDownloadLoading: boolean
}>()
const confirmedStatementIds = defineModel<string[]>('confirmedStatementIds', { required: true })
const emit = defineEmits<{
  goToAnswer: [answer: IFinalCheckMissingAnswer]
  exportPdf: []
}>()

const { t, locale } = useI18n()

const text = (value: ILocalizedText | undefined) => localizedText(value, locale.value)

const pageNumberOf = (step: number) => props.steps.indexOf(step) + 1

interface IStatementGroup {
  key: string
  title: string
  statements: { statementId: string; text: ILocalizedText }[]
}

/** The statements to tick: those for all applications, then each chosen data source's own (FDPG-6). */
const statementGroups = computed<IStatementGroup[]>(() =>
  [
    { key: 'shared', title: t('proposal.finalCheck_statementsAll'), statements: props.guide?.statements ?? [] },
    ...(props.dataSources ?? []).map((source) => ({
      key: source.key,
      title: t('proposal.finalCheck_statementsOnlyFor', { name: source.label }),
      statements: source.statements,
    })),
  ].filter((group) => group.statements.length > 0),
)

/** What the researcher confirmed at the latest hand-in, in the same groups. */
const confirmedGroups = computed<IStatementGroup[]>(() =>
  [
    { key: 'shared', title: t('proposal.finalCheck_statementsAll'), statements: props.confirmation?.statements ?? [] },
    ...(props.confirmation?.dataSources ?? []).map((source) => ({
      key: source.key,
      title: t('proposal.finalCheck_statementsOnlyFor', {
        name: props.dataSources?.find((known) => known.key === source.key)?.label ?? source.key,
      }),
      statements: source.statements,
    })),
  ].filter((group) => group.statements.length > 0),
)

/** The page title the sidebar shows (`ProposalSidebar.vue`). */
const stepTitleKey = (step: number) => `sidebar.${CreatPrposalSteps[step]}`

const toggle = (statementId: string, checked: boolean) => {
  const others = confirmedStatementIds.value.filter((id) => id !== statementId)
  confirmedStatementIds.value = checked ? [...others, statementId] : others
}

const onStatementTextClick = (event: MouseEvent, statementId: string) => {
  if (props.disabled || (event.target instanceof Element && event.target.closest('a'))) {
    return
  }
  toggle(statementId, !confirmedStatementIds.value.includes(statementId))
}
</script>

<style lang="scss" scoped>
@use '@/assets/sass/variable' as *;

.final-check {
  &__title {
    margin: 0 0 4px;
  }

  &__lead {
    margin: 0 0 16px;
  }

  &__columns {
    display: flex;
    gap: 24px;
    align-items: flex-start;
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__aside {
    flex: none;
    width: 280px;
  }

  &__status {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 24px;

    th,
    td {
      padding: 10px 12px;
      border-bottom: 1px solid $gray-500;
      text-align: left;
      vertical-align: top;
    }

    th {
      background-color: $blue-5;
    }
  }

  &__part {
    width: 220px;
    font-weight: 600;
  }

  &__state {
    display: inline-flex;
    gap: 6px;
    align-items: center;

    &.is-complete {
      color: $medium-green;
    }

    &.is-missing {
      color: $error;
    }
  }

  &__missing {
    margin: 6px 0 0;
    padding-left: 20px;
  }

  &__hint {
    margin: 0 0 8px;
  }

  &__group-title {
    margin: 12px 0 4px;
  }

  &__statement {
    display: flex;
    gap: 10px;
    align-items: flex-start;
    padding: 8px 0;
    border-bottom: 1px solid $gray-300;
  }

  &__statement-text {
    flex: 1;
    padding: 6px 0 0;
    height: auto;
    overflow: visible;
    cursor: pointer;

    &.is-read-only {
      cursor: auto;
    }
  }

  &__confirmed-icon {
    flex: none;
    margin-top: 8px;
    color: $medium-green;
  }

  &__box {
    padding: 14px 16px;
    margin-bottom: 16px;
    border: 1px solid $gray-500;
    border-radius: 6px;
  }

  &__box-label {
    font-weight: 600;
    margin-bottom: 6px;
  }

  &__box-text {
    margin: 0 0 10px;
  }
}
</style>
