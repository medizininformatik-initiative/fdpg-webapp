import { loadReleasedForm } from '@/components/configured-form/released-forms'
import { useOfferedDataSourcesStore } from '@/stores/offered-data-sources/offered-data-sources.store'
import { CreatPrposalSteps } from '@/types/create-proposal-steps.enum'
import type { IFormDefinition, IFormProblem } from '@/types/form-definition.types'
import type { IFinalCheckMissingAnswer } from '@/types/guide.types'
import type { IConfiguredDataSourcePart, IProposal } from '@/types/proposal.types'
import {
  BASIC_FIELD_LABEL_KEYS,
  missingAnswersOfPage,
  questionAnchorId,
  WIZARD_PAGE_OF_STEP,
} from '@/utils/configured-form'
import { localizedText } from '@/utils/localized-text.util'
import { freeTextInputId, freeTextLabel, isFreeTextRequired } from '@/utils/variable-free-text'
import axios from 'axios'
import { computed, reactive, type Ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

const versionId = (part: IConfiguredDataSourcePart) => `${part.key}@${part.formVersion}`

/** The server's field id of page 3's free text, which is no question of the form. */
const FREE_TEXT_FIELD_ID = 'variableText'

/** The steps with own questions, in page order. */
const CHECKED_STEPS = (Object.keys(WIZARD_PAGE_OF_STEP).map(Number) as CreatPrposalSteps[]).sort(
  (a, b) => WIZARD_PAGE_OF_STEP[a]! - WIZARD_PAGE_OF_STEP[b]!,
)

/**
 * The browser's check of an application's configured data sources (FDPG-7, NF-A18), for "Next Step", page 9 and
 * the basic fields. It follows the server's rules at hand-in (`answer-rules.util.ts`, `basic-field-answers.util.ts`),
 * so the researcher sees a missing answer on its page and not as a refused hand-in. An application without a
 * configured data source (MII, DIfE) has nothing to check: every list is empty and every basic field is asked.
 *
 * @param proposal the application the wizard holds
 */
export const useConfiguredFormCheck = (proposal: Ref<IProposal | undefined>) => {
  const { t, locale } = useI18n()
  const offeredStore = useOfferedDataSourcesStore()

  const parts = computed<IConfiguredDataSourcePart[]>(() => proposal.value?.configuredDataSources ?? [])
  const forms = reactive<Record<string, IFormDefinition>>({})
  const failed = reactive<Record<string, boolean>>({})
  const checked = reactive(new Set<CreatPrposalSteps>())

  const methodOf = (part: IConfiguredDataSourcePart) => offeredStore.configuredByKey[part.key]?.variableMethod

  const loadForm = async (part: IConfiguredDataSourcePart): Promise<void> => {
    const id = versionId(part)
    try {
      // The variable method decides whether page 3's free text is required. The store catches its own errors.
      await offeredStore.loadOne(part.key)
      forms[id] ??= await loadReleasedForm(part.key, part.formVersion)
      delete failed[id]
    } catch (error) {
      console.warn(error)
      failed[id] = true
    }
  }

  /** Resolves once the form version of every configured data source is loaded or has failed to load. */
  const ready = async (): Promise<void> => {
    await Promise.all(parts.value.filter((part) => part.formVersion !== undefined).map(loadForm))
  }
  watch(() => parts.value.map(versionId).join('|'), ready, { immediate: true })

  const settingsOf = (key: string) =>
    parts.value
      .map((part) => forms[versionId(part)])
      .filter((form) => form !== undefined)
      .map((form) => form.basicFields?.find((field) => field.key === key))

  /**
   * Whether the application asks a basic field: not when every configured data source switched it off. True while
   * the forms load, so a field does not vanish because of a slow or failed request; for fields outside the
   * catalogue; and for a field a form version stored before the field joined the catalogue has no row for (FDPG-7:
   * project abbreviation, project duration, project responsible), which that version asks and does not require.
   */
  const isBasicFieldAsked = (key: string): boolean => {
    const settings = settingsOf(key)
    const isLoaded = settings.length > 0 && settings.length === parts.value.length
    return !isLoaded || settings.some((setting) => setting?.enabled !== false)
  }

  /**
   * Whether a basic field is required: one configured data source that asks and requires it is enough (W-4
   * decision 3). Fields outside the catalogue, and the fields that are never required (FDPG-7: project abbreviation,
   * project duration, project responsible), are not. Only for an application to a configured data source; MII and
   * DIfE keep today's rules.
   */
  const isBasicFieldRequired = (key: string): boolean =>
    settingsOf(key).some((setting) => setting?.enabled && setting.required)

  const missingOf = (part: IConfiguredDataSourcePart, step: CreatPrposalSteps): IFinalCheckMissingAnswer[] => {
    const page = WIZARD_PAGE_OF_STEP[step]
    const form = forms[versionId(part)]
    if (!page || !form) {
      return []
    }
    const questions = missingAnswersOfPage(form.elements, page, part.answers).map((element) => ({
      step,
      prop: `configuredDataSources.${part.key}.${element.fieldId}`,
      anchorId: questionAnchorId(element.fieldId!),
      label: localizedText(element.label, locale.value),
    }))
    const isTextMissing =
      step === CreatPrposalSteps.Variables &&
      isFreeTextRequired(methodOf(part), form.variables) &&
      !part.variableText?.trim()
    if (!isTextMissing) {
      return questions
    }
    // Page 3 asks for the free text before the data source's own questions.
    return [
      {
        step,
        prop: `configuredDataSources.${part.key}.${FREE_TEXT_FIELD_ID}`,
        anchorId: freeTextInputId(part.key),
        label: freeTextLabel(methodOf(part), form.variables, locale.value, t),
      },
      ...questions,
    ]
  }

  /**
   * The required own questions of one page without an answer, of every configured data source; on page 3 also the
   * required free text (FDPG-61).
   */
  const missingOnStep = (step: CreatPrposalSteps): IFinalCheckMissingAnswer[] =>
    parts.value.flatMap((part) => missingOf(part, step))

  /**
   * The same for one data source over all pages, for its line on page 9. A form or method
   * that could not be loaded is reported too: what it requires is unknown, so the part must not read "Complete".
   */
  const missingOfPart = (key: string): IFinalCheckMissingAnswer[] => {
    const part = parts.value.find((candidate) => candidate.key === key)
    if (!part) {
      return []
    }
    if (failed[versionId(part)] || (forms[versionId(part)] && !methodOf(part))) {
      return [
        {
          step: CHECKED_STEPS[0],
          prop: `configuredDataSources.${key}`,
          label: t('proposal.configuredForm_loadError'),
        },
      ]
    }
    return CHECKED_STEPS.flatMap((step) => missingOf(part, step))
  }

  /** "Next Step": checks one page and from now on marks its missing questions in red. */
  const checkStep = async (step: CreatPrposalSteps): Promise<IFinalCheckMissingAnswer[]> => {
    await ready()
    checked.add(step)
    return missingOnStep(step)
  }

  /** Page 9: checks every page and from now on marks the missing questions in red. */
  const checkAll = async (): Promise<void> => {
    await ready()
    CHECKED_STEPS.forEach((step) => checked.add(step))
  }

  /** For `ConfiguredStepPart`'s `show-missing`. */
  const wasChecked = (step: CreatPrposalSteps): boolean => checked.has(step)

  const nameOf = (problem: IFormProblem): string => {
    if (problem.fieldId) {
      const element = Object.values(forms)
        .flatMap((form) => form.elements)
        .find((candidate) => candidate.fieldId === problem.fieldId)
      return localizedText(element?.label, locale.value)
    }
    const labelKey = BASIC_FIELD_LABEL_KEYS[String(problem.params?.key)]
    return labelKey ? t(labelKey) : ''
  }

  /**
   * Why the server refused the answers of a configured part: one text per problem, led by the question's name.
   * Empty for every other error, so the caller keeps its own message.
   */
  const refusalReasons = (error: unknown): string[] => {
    const problems: unknown = axios.isAxiosError(error) ? error.response?.data?.problems : undefined
    if (!Array.isArray(problems)) {
      return []
    }
    return (problems as IFormProblem[]).map((problem) => {
      const reason = t(`proposal.answerProblem_${problem.code}`, problem.params ?? {})
      const name = nameOf(problem)
      return name ? `${name}: ${reason}` : reason
    })
  }

  return {
    ready,
    isBasicFieldAsked,
    isBasicFieldRequired,
    missingOnStep,
    missingOfPart,
    checkStep,
    checkAll,
    wasChecked,
    refusalReasons,
  }
}
