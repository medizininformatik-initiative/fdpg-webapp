import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { AxiosError, type AxiosResponse } from 'axios'
import { reactive, ref } from 'vue'
import { clearReleasedForms } from '@/components/configured-form/released-forms'
import { useConfiguredFormCheck } from '@/composables/use-configured-form-check'
import { CreatPrposalSteps } from '@/types/create-proposal-steps.enum'
import { FormElementType, type IFormDefinition } from '@/types/form-definition.types'
import type { IProposal } from '@/types/proposal.types'

vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({ t: (key: string) => key, locale: ref('en') })),
}))

const getVersion = vi.fn()
vi.mock('@/services/form-definition/form-definition.service', () => ({
  FormDefinitionService: vi.fn().mockImplementation(() => ({ getVersion })),
}))

const offered = reactive({
  configuredByKey: {} as Record<string, { variableMethod: string }>,
  loadOne: vi.fn(),
})
vi.mock('@/stores/offered-data-sources/offered-data-sources.store', () => ({
  useOfferedDataSourcesStore: () => offered,
}))

const form = (overrides: Partial<IFormDefinition> = {}) =>
  ({
    dataSourceKey: 'GEMTEX',
    version: 2,
    basicFields: [
      { key: 'keywords', enabled: true, required: true },
      { key: 'projectFunding', enabled: false, required: false },
      { key: 'desiredStartTime', enabled: true, required: false },
    ],
    elements: [
      { fieldId: 'cases', page: 4, order: 0, type: FormElementType.ShortText, label: { en: 'Cases' }, required: true },
      { fieldId: 'texts', page: 3, order: 0, type: FormElementType.LongText, label: { en: 'Texts' }, required: true },
      { fieldId: 'note', page: 3, order: 1, type: FormElementType.LongText, label: { en: 'Note' } },
    ],
    ...overrides,
  }) as unknown as IFormDefinition

const application = (answers: Record<string, unknown> = {}, keys = ['GEMTEX']) =>
  ref({
    configuredDataSources: keys.map((key) => ({ key, formVersion: 2, answers })),
  } as unknown as IProposal)

const refusal = (data: unknown) =>
  new AxiosError('Bad Request', '400', undefined, undefined, { status: 400, data } as AxiosResponse)

describe('useConfiguredFormCheck (FDPG-7)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    clearReleasedForms()
    getVersion.mockResolvedValue(form())
    offered.configuredByKey = { GEMTEX: { variableMethod: 'A' }, DIFE: { variableMethod: 'C' } }
  })

  it('finds the missing required questions of one page and marks only that page as checked', async () => {
    const check = useConfiguredFormCheck(application())
    const missing = await check.checkStep(CreatPrposalSteps.Variables)

    expect(missing).toEqual([
      {
        step: CreatPrposalSteps.Variables,
        prop: 'configuredDataSources.GEMTEX.texts',
        anchorId: 'configured-question-texts',
        label: 'Texts',
      },
    ])
    expect(check.wasChecked(CreatPrposalSteps.Variables)).toBe(true)
    expect(check.wasChecked(CreatPrposalSteps.Casesohort)).toBe(false)
  })

  it('lists the missing questions of a data source in page order for page 9', async () => {
    const proposal = application()
    const check = useConfiguredFormCheck(proposal)
    await check.checkAll()
    expect(check.missingOfPart('GEMTEX').map((answer) => answer.label)).toEqual(['Texts', 'Cases'])
    expect(check.wasChecked(CreatPrposalSteps.Casesohort)).toBe(true)

    proposal.value.configuredDataSources![0].answers = { texts: 'Letters', cases: '500' }
    expect(check.missingOfPart('GEMTEX')).toEqual([])
  })

  describe("page 3's free text", () => {
    const missingText = (key: string, label: string) => ({
      step: CreatPrposalSteps.Variables,
      prop: `configuredDataSources.${key}.variableText`,
      anchorId: `variable-free-text-${key}`,
      label,
    })

    it('is always required with Method C, first on page 3 and on no other page', async () => {
      const proposal = application({}, ['DIFE'])
      const check = useConfiguredFormCheck(proposal)
      const missing = await check.checkStep(CreatPrposalSteps.Variables)
      expect(missing[0]).toEqual(missingText('DIFE', 'proposal.variables_freeTextLabelC'))
      expect(missing).toHaveLength(2)
      expect(await check.checkStep(CreatPrposalSteps.Casesohort)).toHaveLength(1)

      proposal.value.configuredDataSources![0].variableText = '  '
      expect(check.missingOfPart('DIFE')).toHaveLength(3)
      proposal.value.configuredDataSources![0].variableText = 'Blood pressure'
      expect(check.missingOfPart('DIFE')).toHaveLength(2)
    })

    it('is required with Method A and B only when the form version says so', async () => {
      getVersion.mockResolvedValue(
        form({ variables: { freeTextRequired: true, freeTextLabel: { en: 'More wishes' } } }),
      )
      const check = useConfiguredFormCheck(application({ texts: 'Letters' }))
      expect(await check.checkStep(CreatPrposalSteps.Variables)).toEqual([missingText('GEMTEX', 'More wishes')])
    })

    it('does not call a part complete while the method is unknown', async () => {
      offered.configuredByKey = {}
      const check = useConfiguredFormCheck(application({ texts: 'Letters', cases: '5' }))
      await check.checkAll()
      expect(check.missingOfPart('GEMTEX').map((answer) => answer.label)).toEqual(['proposal.configuredForm_loadError'])
    })
  })

  it('follows the switches of the form for the basic fields', async () => {
    const check = useConfiguredFormCheck(application())
    await check.ready()
    expect(check.isBasicFieldAsked('keywords')).toBe(true)
    expect(check.isBasicFieldRequired('keywords')).toBe(true)
    expect(check.isBasicFieldAsked('projectFunding')).toBe(false)
    expect(check.isBasicFieldRequired('projectFunding')).toBe(false)
    expect(check.isBasicFieldRequired('desiredStartTime')).toBe(false)
  })

  it('always asks and never requires the project duration, which is outside the catalogue', async () => {
    const check = useConfiguredFormCheck(application())
    await check.ready()
    expect(check.isBasicFieldAsked('projectDuration')).toBe(true)
    expect(check.isBasicFieldRequired('projectDuration')).toBe(false)
  })

  it('asks and requires a basic field when one of several data sources does', async () => {
    const other = form({
      dataSourceKey: 'DIFE',
      basicFields: [{ key: 'projectFunding', enabled: true, required: true }],
    })
    getVersion.mockImplementation(async (key: string) => (key === 'DIFE' ? other : form()))
    const check = useConfiguredFormCheck(application({}, ['GEMTEX', 'DIFE']))
    await check.ready()
    expect(check.isBasicFieldAsked('projectFunding')).toBe(true)
    expect(check.isBasicFieldRequired('projectFunding')).toBe(true)
  })

  it('does not call a part complete when its form cannot be loaded, and keeps the basic fields', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    getVersion.mockRejectedValue(new Error('500'))
    const check = useConfiguredFormCheck(application())
    await check.checkAll()
    expect(check.missingOfPart('GEMTEX').map((answer) => answer.label)).toEqual(['proposal.configuredForm_loadError'])
    expect(check.isBasicFieldAsked('projectFunding')).toBe(true)
  })

  it('has nothing to check for an MII application', async () => {
    const check = useConfiguredFormCheck(ref({ selectedDataSources: ['MII'] } as unknown as IProposal))
    expect(await check.checkStep(CreatPrposalSteps.Variables)).toEqual([])
    expect(check.isBasicFieldAsked('projectFunding')).toBe(true)
    expect(getVersion).not.toHaveBeenCalled()
  })

  it('loads the form of a data source added later', async () => {
    const proposal = ref({ configuredDataSources: [] } as unknown as IProposal)
    const check = useConfiguredFormCheck(proposal)
    proposal.value = application().value
    await flushPromises()
    expect(check.missingOfPart('GEMTEX')).toHaveLength(2)
  })

  it('names the question or basic field of each reason the server gives', async () => {
    const check = useConfiguredFormCheck(application())
    await check.ready()
    const reasons = check.refusalReasons(
      refusal({
        problems: [
          { code: 'ANSWER_REQUIRED', fieldId: 'texts' },
          { code: 'BASIC_FIELD_REQUIRED', page: 6, params: { key: 'keywords' } },
          { code: 'ANSWER_UNKNOWN_FIELD', fieldId: 'gone' },
        ],
      }),
    )
    expect(reasons).toEqual([
      'Texts: proposal.answerProblem_ANSWER_REQUIRED',
      'proposal.keywords: proposal.answerProblem_BASIC_FIELD_REQUIRED',
      'proposal.answerProblem_ANSWER_UNKNOWN_FIELD',
    ])
  })

  it('leaves every other error to the caller', () => {
    const check = useConfiguredFormCheck(application())
    expect(check.refusalReasons(refusal({ message: 'no' }))).toEqual([])
    expect(check.refusalReasons(new Error('offline'))).toEqual([])
  })
})
