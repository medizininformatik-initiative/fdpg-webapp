<template>
  <div class="configured-form-preview" data-testid="configured-form-preview">
    <p class="configured-form-preview__lead">{{ t('proposal.configuredForm_previewLead') }}</p>

    <el-radio-group v-model="page" class="configured-form-preview__pages" :aria-label="t('admin.formPreview_pages')">
      <el-radio-button v-for="pageNumber in FORM_PAGES" :key="pageNumber" :value="pageNumber">
        {{ pageNumber }}. {{ t(PAGE_TITLE_KEYS[pageNumber]) }}
      </el-radio-button>
    </el-radio-group>

    <section class="configured-form-preview__page" :data-testid="`configured-form-preview-page-${page}`">
      <h3>{{ page }}. {{ t(PAGE_TITLE_KEYS[page]) }}</h3>

      <!-- The basic fields stay above the data source's own questions (PHASE1-RULES decision 9). -->
      <ul v-if="basicFieldsOfPage.length > 0" class="configured-form-preview__basic-fields">
        <li
          v-for="field in basicFieldsOfPage"
          :key="field.key"
          :class="{ 'is-off': !field.enabled }"
          :data-testid="`configured-form-preview-basic-${field.key}`"
        >
          <span>{{ t(BASIC_FIELD_LABEL_KEYS[field.key] ?? field.key) }}</span>
          <span v-if="field.enabled && field.required" class="configured-form-preview__required" aria-hidden="true">
            *
          </span>
          <el-tag v-if="!field.enabled" size="small" type="info">{{ t('proposal.configuredForm_notAsked') }}</el-tag>
        </li>
      </ul>

      <ConfiguredQuestionList v-model="answers" :elements="form.elements" :page="page" :read-only="readOnly" />

      <!-- Page 3's free-text field, which every form has and no data source can remove. -->
      <VariableFreeTextField
        v-if="page === WizardPage.Variables"
        :method="variableMethod"
        :settings="form.variables"
        disabled
        id-suffix="preview"
      />

      <!-- Page 3 always asks the free-text field, so it is never an empty page. -->
      <el-empty
        v-if="basicFieldsOfPage.length === 0 && questionCount === 0 && page !== WizardPage.Variables"
        :description="t('proposal.configuredForm_emptyPage')"
        :image-size="60"
      />
    </section>
  </div>
</template>

<script setup lang="ts">
/**
 * The read-only renderer of a form definition, a draft or a version, page by page as researchers see it
 * (FDPG-17, INTERFACES section 7). The editor (FDPG-13) and Admin's release review embed it. Answers typed
 * here are never saved.
 */
import ConfiguredQuestionList from '@/components/configured-form/ConfiguredQuestionList.vue'
import VariableFreeTextField from '@/components/configured-variables/VariableFreeTextField.vue'
import type { VariableMethod } from '@/types/data-source-config.types'
import { type IBasicField, type IFormDraftSave, WizardPage } from '@/types/form-definition.types'
import { type ConfiguredAnswers, questionsOfPage } from '@/utils/configured-form'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const props = withDefaults(
  defineProps<{
    form: Pick<IFormDraftSave, 'basicFields' | 'elements' | 'variables'>
    /** The basic-field catalogue (`GET /form-definitions/basic-fields`), for each field's page and order. */
    catalogue: IBasicField[]
    /** The data source's variable method; it decides what page 3's free-text field asks for. */
    variableMethod?: VariableMethod
    /** True: nothing can be typed. False: the reviewer can try the questions; nothing is saved. */
    readOnly?: boolean
  }>(),
  { readOnly: false },
)

const { t } = useI18n()

/** Pages 3 to 8 carry the form; the titles are the wizard's own step titles. */
const FORM_PAGES = [3, 4, 5, 6, 7, 8] as const
const PAGE_TITLE_KEYS: Record<number, string> = {
  3: 'sidebar.Variables',
  4: 'sidebar.Casesohort',
  5: 'sidebar.DataUsage',
  6: 'sidebar.ProjectDetails',
  7: 'sidebar.ProjectParticipants',
  8: 'sidebar.ResearchProject',
}

/** The basic fields' names, from the existing proposal texts where today's wizard has them. */
const BASIC_FIELD_LABEL_KEYS: Record<string, string> = {
  typeOfUse: 'proposal.typeOfUse',
  projectTitle: 'proposal.projectTitle',
  desiredStartTime: 'proposal.desiredStartTime',
  keywords: 'proposal.keywords',
  projectFunding: 'proposal.projectFunding',
  fundingReferenceNumber: 'proposal.fundingReferenceNumber',
  personalDetails: 'proposal.personalDetails',
  institution: 'proposal.configuredForm_institution',
  participants: 'proposal.participatingScientists',
  projectDetails: 'proposal.projectDetails',
}

const page = ref<number>(FORM_PAGES[0])
const answers = ref<ConfiguredAnswers>({})

const basicFieldsOfPage = computed(() => {
  const settings = new Map((props.form.basicFields ?? []).map((row) => [row.key, row]))
  // "Type of use" is asked as a question with the data source's own options, so it is not listed a second time.
  const asQuestions = new Set<string | undefined>(props.form.elements.map((element) => element.basicField))
  return props.catalogue
    .filter((field) => field.page === page.value && !asQuestions.has(field.key))
    .map((field) => ({
      key: field.key,
      enabled: settings.get(field.key)?.enabled ?? false,
      required: settings.get(field.key)?.required ?? false,
    }))
})

const questionCount = computed(() => questionsOfPage(props.form.elements, page.value).length)
</script>

<style lang="scss" scoped>
.configured-form-preview {
  &__lead {
    color: var(--el-text-color-secondary);
  }

  &__pages {
    margin: 16px 0 24px;
  }

  &__page h3 {
    margin-top: 0;
  }

  &__basic-fields {
    list-style: none;
    padding: 12px 16px;
    margin: 0 0 24px;
    background: var(--el-fill-color-light);
    border-radius: 4px;

    li {
      display: flex;
      gap: 8px;
      align-items: center;
      padding: 4px 0;
    }

    li.is-off {
      color: var(--el-text-color-placeholder);
      text-decoration: line-through;
    }
  }

  &__required {
    color: var(--el-color-danger);
  }
}
</style>
