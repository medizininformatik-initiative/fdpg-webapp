import ConfiguredStepPart from '@/components/configured-form/ConfiguredStepPart.vue'
import { clearReleasedForms } from '@/components/configured-form/released-forms'
import { CreatPrposalSteps } from '@/types/create-proposal-steps.enum'
import { VariableMethod } from '@/types/data-source-config.types'
import type { IFormDefinition } from '@/types/form-definition.types'
import type { IProposal } from '@/types/proposal.types'
import { render, screen } from '@testing-library/vue'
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
  props: ['proposalId', 'dataSourceKey', 'disabled'],
  template: '<div :data-testid="`part-${dataSourceKey}`" :data-disabled="String(disabled)" />',
}

const proposal = (key = 'GEMTEX'): IProposal =>
  ({
    _id: 'p1',
    configuredDataSources: [{ key, formVersion: 1, answers: {} }],
  }) as unknown as IProposal

const renderPart = async (step: CreatPrposalSteps, reviewMode = false, key = 'GEMTEX') => {
  render(ConfiguredStepPart, {
    props: { step, reviewMode, modelValue: proposal(key) },
    global: { stubs: { VariableSelectionPart: variableSelectionStub } },
  })
  await Promise.resolve()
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

  it('shows nothing for a data source whose variables are not a template', async () => {
    offered.configuredByKey = { DIFE_B: { key: 'DIFE_B', variableMethod: VariableMethod.B } }

    await renderPart(CreatPrposalSteps.Variables, false, 'DIFE_B')

    expect(screen.queryByTestId('part-DIFE_B')).not.toBeInTheDocument()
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
})
