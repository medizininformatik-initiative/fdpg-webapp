<template>
  <div class="configured-form-preview" data-testid="configured-form-preview">
    <p class="configured-form-preview__lead">{{ t('proposal.configuredForm_previewLead') }}</p>

    <el-radio-group v-model="page" class="configured-form-preview__pages" :aria-label="t('admin.formPreview_pages')">
      <el-radio-button v-for="pageNumber in FORM_PAGES" :key="pageNumber" :value="pageNumber">
        {{ pageNumber }}. {{ t(PAGE_TITLE_KEYS[pageNumber]) }}
      </el-radio-button>
    </el-radio-group>

    <!-- Page 2: the released guide page, as the wizard shows it (FDPG-6). The same for every data source. -->
    <section
      v-if="page === WizardPage.Guide"
      v-loading="guideState === 'loading'"
      class="configured-form-preview__page"
      data-testid="configured-form-preview-page-2"
    >
      <!-- FDPG-6: the data source's own notes in its tab, next to the shared guide. -->
      <GuidePage
        v-if="guide?.blocks.length || previewSources[0]?.notes.length"
        :guide="guide"
        :data-sources="previewSources"
        :notes-image-loader="loadNotesImage"
      />
      <el-empty
        v-else-if="guideState === 'failed'"
        :description="t('general.errorFetchingData')"
        :image-size="60"
        data-testid="configured-form-preview-guide-error"
      />
      <el-empty
        v-else-if="guideState === 'loaded'"
        :description="t('admin.formPreview_noGuide')"
        :image-size="60"
        data-testid="configured-form-preview-no-guide"
      />
    </section>

    <!-- Page 9: the final check with the released statements (FDPG-6). Ticked boxes are never saved. -->
    <section
      v-else-if="page === WizardPage.FinalCheck"
      v-loading="guideState === 'loading'"
      class="configured-form-preview__page"
      data-testid="configured-form-preview-page-9"
    >
      <p class="configured-form-preview__hint">{{ t('admin.formPreview_finalCheckHint') }}</p>
      <el-alert
        v-if="guideState === 'failed'"
        type="error"
        :closable="false"
        :title="t('general.errorFetchingData')"
        class="configured-form-preview__alert"
        data-testid="configured-form-preview-guide-error"
      />
      <FinalCheckPage
        v-if="guideState === 'loaded' || guideState === 'failed'"
        v-model:confirmed-statement-ids="confirmedStatementIds"
        :guide="guide"
        :parts="finalCheckParts"
        :steps="PAGE_STEPS"
        next-version="0.1"
        :data-sources="previewSources"
        :disabled="readOnly"
        :can-download="false"
        :is-download-loading="false"
        @go-to-answer="goToAnswer"
      />
    </section>

    <section v-else class="configured-form-preview__page" :data-testid="`configured-form-preview-page-${page}`">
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
          <!-- Set here with the project details, but researchers fill it in on page 1 (18 December 2026). -->
          <small v-if="field.filledOn" class="muted" :data-testid="`configured-form-preview-filled-on-${field.key}`">
            ({{ t('admin.basicField_filledOnPage', { page: field.filledOn }) }})
          </small>
        </li>
      </ul>

      <!--
        The data source's own part in its tab, as the wizard shows it (PHASE1-RULES decision 9); the basic fields
        stay above it. Page 3 starts with the free-text field, which every form has.
      -->
      <ConfiguredPartTabs
        v-if="page === WizardPage.Variables || questionCount > 0"
        :tabs="previewTabs"
        id-prefix="configured-preview"
        :label="t('proposal.configuredForm_tabs')"
      >
        <VariableFreeTextField
          v-if="page === WizardPage.Variables"
          class="configured-form-preview__free-text"
          :method="variableMethod"
          :settings="form.variables"
          disabled
          :id-suffix="FREE_TEXT_ID_SUFFIX"
        />

        <ConfiguredQuestionList v-model="answers" :elements="form.elements" :page="page" :read-only="readOnly" />
      </ConfiguredPartTabs>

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
import { normalizeBasicRows } from '@/utils/form-editor.util'
/**
 * The read-only renderer of a form definition, a draft or a version, page by page as researchers see it
 * (FDPG-17, INTERFACES section 7): pages 2 to 9. `/ds/preview` and Admin's release review embed it. Answers
 * typed and statements ticked here are never saved.
 */
import ConfiguredPartTabs from '@/components/configured-form/ConfiguredPartTabs.vue'
import ConfiguredQuestionList from '@/components/configured-form/ConfiguredQuestionList.vue'
import VariableFreeTextField from '@/components/configured-variables/VariableFreeTextField.vue'
import FinalCheckPage from '@/components/guide/FinalCheckPage.vue'
import GuidePage from '@/components/guide/GuidePage.vue'
import { GuideService } from '@/services/guide/guide.service'
import { CreatPrposalSteps } from '@/types/create-proposal-steps.enum'
import type { VariableMethod } from '@/types/data-source-config.types'
import { type IBasicField, type IFormDefinition, type IFormDraftSave, WizardPage } from '@/types/form-definition.types'
import type {
  IDataSourceGuideTexts,
  IFinalCheckMissingAnswer,
  IFinalCheckPart,
  IGuideVersion,
} from '@/types/guide.types'
import { FormDefinitionService } from '@/services/form-definition/form-definition.service'
import {
  BASIC_FIELD_LABEL_KEYS,
  type ConfiguredAnswers,
  missingAnswersOfPage,
  questionAnchorId,
  questionsOfPage,
  WIZARD_PAGE_OF_STEP,
} from '@/utils/configured-form'
import { localizedText } from '@/utils/localized-text.util'
import { freeTextInputId, freeTextLabel, isFreeTextRequired } from '@/utils/variable-free-text'
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

const props = withDefaults(
  defineProps<{
    /** With the data source's notes and statements (FDPG-6) when the form carries them. */
    form: Pick<IFormDraftSave, 'basicFields' | 'elements' | 'variables'> &
      Partial<Pick<IFormDefinition, 'dataSourceKey' | 'version' | 'notes' | 'statements'>>
    /** The basic-field catalogue (`GET /form-definitions/basic-fields`), for each field's page and order. */
    catalogue: IBasicField[]
    /** The data source's variable method; it decides what page 3's free-text field asks for. */
    variableMethod?: VariableMethod
    /** True: nothing can be typed. False: the reviewer can try the questions; nothing is saved. */
    readOnly?: boolean
    /** The data source's name, for its line in page 9's status. */
    dataSourceLabel?: string
  }>(),
  { readOnly: false, dataSourceLabel: '' },
)

const { t, locale } = useI18n()

/** Pages 2 to 9 as the wizard numbers them; the titles are the wizard's own step titles. */
const FORM_PAGES = [2, 3, 4, 5, 6, 7, 8, 9] as const
const PAGE_TITLE_KEYS: Record<number, string> = {
  2: 'sidebar.Guide',
  3: 'sidebar.Variables',
  4: 'sidebar.Casesohort',
  5: 'sidebar.DataUsage',
  6: 'sidebar.ProjectDetails',
  7: 'sidebar.ProjectParticipants',
  8: 'sidebar.ResearchProject',
  9: 'sidebar.FinalCheck',
}
/** The wizard's steps in page order, so page 9 numbers its links as the wizard does. */
const PAGE_STEPS: CreatPrposalSteps[] = [
  CreatPrposalSteps.DataSources,
  CreatPrposalSteps.Guide,
  CreatPrposalSteps.Variables,
  CreatPrposalSteps.Casesohort,
  CreatPrposalSteps.DataUsage,
  CreatPrposalSteps.ProjectDetails,
  CreatPrposalSteps.ProjectParticipants,
  CreatPrposalSteps.ResearchProject,
  CreatPrposalSteps.FinalCheck,
]
const FREE_TEXT_ID_SUFFIX = 'preview'

/** The page shown. `/ds/preview` keeps it while it switches between the versions. */
const page = defineModel<number>('page', { default: 3 })
const answers = ref<ConfiguredAnswers>({})

const basicFieldsOfPage = computed(() => {
  // A version stored before a field joined the catalogue asks it and does not require it (FDPG-7), as researchers see.
  const settings = new Map(
    normalizeBasicRows(props.catalogue, props.form.basicFields ?? []).map((row) => [row.key, row]),
  )
  // "Type of use" is asked as a question with the data source's own options, so it is not listed a second time.
  const asQuestions = new Set<string | undefined>(props.form.elements.map((element) => element.basicField))
  return props.catalogue
    .filter((field) => field.page === page.value && !asQuestions.has(field.key))
    .map((field) => ({
      key: field.key,
      enabled: settings.get(field.key)?.enabled ?? false,
      required: settings.get(field.key)?.required ?? false,
      filledOn:
        field.researcherPage !== undefined && field.researcherPage !== field.page ? field.researcherPage : undefined,
    }))
})

const questionCount = computed(() => questionsOfPage(props.form.elements, page.value).length)

/** One tab, named after the data source, as researchers see it in the wizard (decision 9). */
const previewTabs = computed(() => [
  { key: 'preview', name: props.dataSourceLabel || t('proposal.configuredForm_tabs') },
])

/** FDPG-6: this form's notes (page 2) and statements (page 9), shown as the wizard shows a chosen data source's. */
const previewSources = computed<IDataSourceGuideTexts[]>(() =>
  props.form.notes?.length || props.form.statements?.length
    ? [
        {
          key: props.form.dataSourceKey ?? 'preview',
          label: props.dataSourceLabel || props.form.dataSourceKey || '',
          formVersion: props.form.version ?? 0,
          notes: props.form.notes ?? [],
          statements: props.form.statements ?? [],
        },
      ]
    : [],
)
const formDefinitionService = new FormDefinitionService()
/** The draft's and the waiting version's pictures too: the editor's route, which the preview's roles read. */
const loadNotesImage = (source: IDataSourceGuideTexts, imageId: string) =>
  formDefinitionService.getNotesImage(source.key, imageId)

// Pages 2 and 9 show the released guide, which is the same for every data source. It is read the first time one
// of them is opened; "Not found" means nothing is released yet.
const guideService = new GuideService()
const guide = ref<IGuideVersion>()
const guideState = ref<'idle' | 'loading' | 'loaded' | 'failed'>('idle')
const confirmedStatementIds = ref<string[]>([])

const loadGuide = async () => {
  guideState.value = 'loading'
  try {
    guide.value = await guideService.getCurrent()
    guideState.value = 'loaded'
  } catch {
    guide.value = undefined
    guideState.value = 'failed'
  }
}

watch(
  page,
  (shown) => {
    if ((shown === WizardPage.Guide || shown === WizardPage.FinalCheck) && guideState.value === 'idle') {
      loadGuide()
    }
  },
  { immediate: true },
)

/**
 * Page 9's line for this data source: the answers the preview still lacks, page by page, as the wizard counts
 * them. The basic fields and MII's part belong to the shared line of a real application, so they are not counted.
 */
const finalCheckParts = computed<IFinalCheckPart[]>(() => {
  const missing: IFinalCheckMissingAnswer[] = []
  for (const step of PAGE_STEPS) {
    const formPage = WIZARD_PAGE_OF_STEP[step]
    if (!formPage) {
      continue
    }
    // Page 3's free text stands before the own questions; the preview cannot fill it in.
    if (formPage === WizardPage.Variables && isFreeTextRequired(props.variableMethod, props.form.variables)) {
      missing.push({
        step,
        prop: 'variableText',
        anchorId: freeTextInputId(FREE_TEXT_ID_SUFFIX),
        label: freeTextLabel(props.variableMethod, props.form.variables, locale.value, t),
      })
    }
    for (const element of missingAnswersOfPage(props.form.elements, formPage, answers.value)) {
      missing.push({
        step,
        prop: element.fieldId!,
        anchorId: questionAnchorId(element.fieldId!),
        label: localizedText(element.label, locale.value),
      })
    }
  }
  return [{ key: 'preview', label: props.dataSourceLabel, missing }]
})

/** A link on page 9 opens the page of the missing answer and scrolls to it. */
const goToAnswer = async (answer: IFinalCheckMissingAnswer) => {
  const target = WIZARD_PAGE_OF_STEP[answer.step as CreatPrposalSteps]
  if (!target) {
    return
  }
  page.value = target
  await nextTick()
  if (answer.anchorId) {
    document.getElementById(answer.anchorId)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}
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

  &__hint {
    margin: 0 0 16px;
    color: var(--el-text-color-secondary);
  }

  &__alert {
    margin-bottom: 16px;
  }

  &__free-text {
    margin: 0 0 24px;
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
