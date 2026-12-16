import ConfiguredStepPart from '@/components/configured-form/ConfiguredStepPart.vue'
import { clearReleasedForms } from '@/components/configured-form/released-forms'
import { CreatPrposalSteps } from '@/types/create-proposal-steps.enum'
import { VariableMethod } from '@/types/data-source-config.types'
import { FormElementType, type IFormDefinition } from '@/types/form-definition.types'
import type { IProposal } from '@/types/proposal.types'
import type { IWaveSelection } from '@/types/data-dictionary.types'
import { flushPromises } from '@vue/test-utils'
import { fireEvent, render, screen } from '@testing-library/vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'

vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({ t: (key: string) => key, locale: ref('en') })),
}))

const getVersion = vi.fn()
vi.mock('@/services/form-definition/form-definition.service', () => ({
  FormDefinitionService: vi.fn().mockImplementation(() => ({ getVersion })),
}))

const offered = { configuredByKey: {} as Record<string, unknown>, loadOne: vi.fn() }
vi.mock('@/stores/offered-data-sources/offered-data-sources.store', () => ({
  useOfferedDataSourcesStore: () => offered,
}))

const emptyForm = {
  dataSourceKey: 'GEMTEX',
  version: 1,
  basicFields: [],
  elements: [],
} as unknown as IFormDefinition

const variableSelectionStub = {
  props: ['proposalId', 'dataSourceKey', 'disabled', 'variableMethod', 'settings', 'text'],
  template:
    '<div :data-testid="`part-${dataSourceKey}`" :data-disabled="String(disabled)"' +
    ' :data-method="variableMethod" :data-required="String(settings?.freeTextRequired)"' +
    ' :data-has-slot="String(!!$slots.default)"><slot /></div>',
}

const CHOSEN: IWaveSelection[] = [{ fileId: 'f24', wave: '2024', version: '1.0', variables: ['age'] }]

const waveSelectionStub = {
  props: ['selections', 'dataSourceKey', 'reviewMode'],
  emits: ['update:selections'],
  setup: () => ({ CHOSEN }),
  template:
    '<button :data-testid="`waves-${dataSourceKey}`" :data-review="String(reviewMode)"' +
    ' :data-chosen="JSON.stringify(selections ?? null)" @click="$emit(\'update:selections\', CHOSEN)" />',
}

const proposal = (key = 'GEMTEX', waveSelections?: IWaveSelection[]): IProposal =>
  ({
    _id: 'p1',
    configuredDataSources: [{ key, formVersion: 1, answers: {}, ...(waveSelections ? { waveSelections } : {}) }],
  }) as unknown as IProposal

const renderPart = async (
  step: CreatPrposalSteps,
  reviewMode = false,
  key = 'GEMTEX',
  application: IProposal = proposal(key),
) => {
  const result = render(ConfiguredStepPart, {
    props: { step, reviewMode, modelValue: application },
    global: { stubs: { VariableSelectionPart: variableSelectionStub, WaveVariableSelection: waveSelectionStub } },
  })
  await flushPromises()
  return result
}

describe('ConfiguredStepPart.vue, the variables part', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    clearReleasedForms()
    getVersion.mockResolvedValue(emptyForm)
    offered.configuredByKey = { GEMTEX: { key: 'GEMTEX', variableMethod: VariableMethod.A } }
  })

  it('shows the variables part of a Method A data source on page 3', async () => {
    await renderPart(CreatPrposalSteps.Variables)

    expect(screen.getByTestId('part-GEMTEX')).toBeInTheDocument()
  })

  it('shows it on no other page', async () => {
    await renderPart(CreatPrposalSteps.ProjectDetails)

    expect(screen.queryByTestId('part-GEMTEX')).not.toBeInTheDocument()
  })

  // The part carries the free-text field, which every configured data source asks for, so it is shown for
  // Method B and C as well; what is inside it differs per method.
  it.each([[VariableMethod.B], [VariableMethod.C]])('shows it for a data source with Method %s', async (method) => {
    offered.configuredByKey = { OTHER: { key: 'OTHER', variableMethod: method } }

    await renderPart(CreatPrposalSteps.Variables, false, 'OTHER')

    expect(screen.getByTestId('part-OTHER').dataset.method).toBe(method)
  })

  it("hands it the page-3 settings of the application's form version", async () => {
    getVersion.mockResolvedValue({ ...emptyForm, variables: { freeTextRequired: true } })

    await renderPart(CreatPrposalSteps.Variables)

    expect(screen.getByTestId('part-GEMTEX').dataset.required).toBe('true')
  })

  // The TMF pin of the workshops: page 3 asks for the variables, then the free text, then the data source's
  // own questions.
  it('stands before the question tabs', async () => {
    getVersion.mockResolvedValue({
      ...emptyForm,
      elements: [{ fieldId: 'f1', page: 3, order: 1, type: FormElementType.ShortText, label: { en: 'Cohort' } }],
    })

    const { container } = await renderPart(CreatPrposalSteps.Variables)

    const rendered = container.querySelectorAll('[data-testid="part-GEMTEX"], [role="tablist"]')
    expect([...rendered].map((node) => node.getAttribute('data-testid') ?? 'tablist')).toEqual([
      'part-GEMTEX',
      'tablist',
    ])
  })

  // A data source paused after it was chosen is not on the offered list any more, so page 3 would show nothing
  // at all unless the application's own data sources are read one by one.
  it("asks for the application's own data source, which may be paused", async () => {
    await renderPart(CreatPrposalSteps.Variables)

    expect(offered.loadOne).toHaveBeenCalledWith('GEMTEX')
  })

  it('hands the review mode down, so a finished application is read-only', async () => {
    await renderPart(CreatPrposalSteps.Variables, true)

    expect(screen.getByTestId('part-GEMTEX').dataset.disabled).toBe('true')
  })

  // FDPG-32, decision 16: Method B's list of waves and variables sits in its data source's part on page 3, in the
  // slot of the variables part, and nowhere else.
  describe("Method B's list of waves and variables", () => {
    beforeEach(() => {
      offered.configuredByKey = { DIETICU: { key: 'DIETICU', variableMethod: VariableMethod.B } }
    })

    it("is given in the slot of the data source's variables part", async () => {
      await renderPart(CreatPrposalSteps.Variables, false, 'DIETICU')

      const part = screen.getByTestId('part-DIETICU')
      expect(part.dataset.hasSlot).toBe('true')
      expect(part.querySelector('[data-testid="waves-DIETICU"]')).not.toBeNull()
    })

    it('shows the waves and variables the application holds', async () => {
      await renderPart(CreatPrposalSteps.Variables, false, 'DIETICU', proposal('DIETICU', CHOSEN))

      expect(JSON.parse(screen.getByTestId('waves-DIETICU').dataset.chosen ?? 'null')).toEqual(CHOSEN)
    })

    it("writes the researcher's choice into the application, which the wizard's autosave stores", async () => {
      const application = proposal('DIETICU')
      await renderPart(CreatPrposalSteps.Variables, false, 'DIETICU', application)

      await fireEvent.click(screen.getByTestId('waves-DIETICU'))

      expect(application.configuredDataSources?.[0]).toEqual(
        expect.objectContaining({ key: 'DIETICU', formVersion: 1, answers: {}, waveSelections: CHOSEN }),
      )
    })

    it.each([
      ['in review mode, or once the application can no longer be changed', true],
      ['while the researcher can change the application', false],
    ])('hands the review mode down %s', async (_case, reviewMode) => {
      await renderPart(CreatPrposalSteps.Variables, reviewMode, 'DIETICU')

      expect(screen.getByTestId('waves-DIETICU').dataset.review).toBe(String(reviewMode))
    })

    it('is shown on no other page', async () => {
      await renderPart(CreatPrposalSteps.ProjectDetails, false, 'DIETICU')

      expect(screen.queryByTestId('waves-DIETICU')).not.toBeInTheDocument()
    })

    it.each([
      ['Method A', VariableMethod.A],
      ['Method C', VariableMethod.C],
      ['a method not known yet', undefined],
    ])('is not given for a data source with %s, so the part keeps its own heading rule', async (_case, method) => {
      offered.configuredByKey = { OTHER: { key: 'OTHER', variableMethod: method } }

      await renderPart(CreatPrposalSteps.Variables, false, 'OTHER')

      expect(screen.getByTestId('part-OTHER').dataset.hasSlot).toBe('false')
      expect(screen.queryByTestId('waves-OTHER')).not.toBeInTheDocument()
    })
  })
})
