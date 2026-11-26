import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import ElementPlus from 'element-plus'
import ProjectTodosConditionReview from '@/components/ProjectTodosConditionReview.vue'
import { useProposalStore } from '@/stores/proposal/proposal.store'
import type { IConditionalApproval, IProjectComponent, IProposal } from '@/types/proposal.types'

vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRoute: vi.fn(() => ({ params: { id: 'proposal-id' } })),
}))

vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({ t: (key: string) => key })),
}))

const ID_A = 'component-a'
const ID_B = 'component-b'
const ID_C = 'component-c'

interface ISetupOptions {
  projectComponents?: IProjectComponent[]
  condition?: Partial<IConditionalApproval>
  isDisabled?: boolean
}

const setup = ({ projectComponents = [], condition = {}, isDisabled = false }: ISetupOptions = {}) => {
  const uacCondition = { location: 'UKL', conditionReasoning: '', dataAmount: 10, ...condition } as IConditionalApproval
  const wrapper = mount(ProjectTodosConditionReview, {
    props: { uacCondition, isDisabled, isDraft: false },
    global: {
      plugins: [
        ElementPlus,
        createTestingPinia({
          createSpy: vi.fn,
          initialState: { Proposal: { currentProposal: { _id: 'proposal-id', projectComponents } as IProposal } },
        }),
      ],
      stubs: { FdpgTextEditor: true, FdpgFormItem: true, FdpgLabel: true, FdpgNumberInput: true },
    },
  })
  return { wrapper, uacCondition }
}

const checkboxes = (wrapper: VueWrapper) => wrapper.findAll('[data-testId="project-components-checklist"] .el-checkbox')
const checkedIds = (wrapper: VueWrapper) =>
  wrapper
    .findAll('[data-testId="project-components-checklist"] input[type="checkbox"]')
    .filter((input) => (input.element as HTMLInputElement).checked)
    .map((input) => (input.element as HTMLInputElement).value)
const positiveEmissions = (wrapper: VueWrapper) =>
  (wrapper.emitted('disableButton') ?? [])
    .map(([payload]) => payload as { value: boolean; button: string })
    .filter((payload) => payload.button === 'positive')
    .map((payload) => payload.value)

const twoActiveAndOneCrossedOut = (): IProjectComponent[] => [
  { _id: ID_A, name: 'Alpha', crossedOut: false },
  { _id: ID_B, name: 'Beta', crossedOut: false },
  { _id: ID_C, name: 'Gamma', crossedOut: true },
]

describe('ProjectTodosConditionReview.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('without project components', () => {
    it.each([
      ['a valid data amount', 10, [false]],
      ['no data amount', undefined, [true]],
    ])('shows no checklist and emits the button states of today with %s', async (_label, dataAmount, expected) => {
      const { wrapper } = setup({ condition: { dataAmount } })
      await flushPromises()

      expect(wrapper.find('[data-testId="project-components-checklist"]').exists()).toBe(false)
      expect(wrapper.emitted('disableButton')).toEqual([
        [{ value: expected[0], button: 'positive' }],
        [{ value: true, button: 'negative' }],
      ])
      ;(wrapper.vm as unknown as { onValidate: (field: string, valid: boolean) => void }).onValidate('dataVolume', true)
      expect(positiveEmissions(wrapper)).toEqual([expected[0], false])
    })

    it('ignores the derived list that has no ids', () => {
      const { wrapper } = setup({ projectComponents: [{ name: 'Derived', crossedOut: false }] })

      expect(wrapper.find('[data-testId="project-components-checklist"]').exists()).toBe(false)
    })
  })

  describe('with project components', () => {
    it('shows one checkbox per entry with the name and the description', () => {
      const { wrapper } = setup({ projectComponents: twoActiveAndOneCrossedOut() })

      const section = wrapper.find('[data-testId="project-components-checklist"]')
      expect(section.text()).toContain('proposal.projectComponents')
      expect(section.text()).toContain('proposal.projectComponentsSelectDescription')
      expect(checkboxes(wrapper).map((checkbox) => checkbox.text())).toEqual([
        'Alpha',
        'Beta',
        'Gamma (proposal.projectComponentsCrossedOutLabel)',
      ])
      expect(checkboxes(wrapper)[2].find('s').text()).toBe('Gamma')
    })

    it('ticks a single entry by default and enables the approve button', async () => {
      const { wrapper, uacCondition } = setup({
        projectComponents: [
          { _id: ID_A, name: 'Alpha', crossedOut: false },
          { _id: ID_C, name: 'Gamma', crossedOut: true },
        ],
      })
      await flushPromises()

      expect(checkedIds(wrapper)).toEqual([ID_A])
      expect(uacCondition.projectComponentIds).toEqual([ID_A])
      expect(positiveEmissions(wrapper)).toEqual([false])
    })

    it('ticks nothing by default with several entries and keeps the approve button disabled', async () => {
      const { wrapper, uacCondition } = setup({ projectComponents: twoActiveAndOneCrossedOut() })
      await flushPromises()

      expect(checkedIds(wrapper)).toEqual([])
      expect(uacCondition.projectComponentIds).toEqual([])
      expect(positiveEmissions(wrapper)).toEqual([true])
      ;(wrapper.vm as unknown as { onValidate: (field: string, valid: boolean) => void }).onValidate('dataVolume', true)
      expect(positiveEmissions(wrapper)).toEqual([true, true])
    })

    it('enables the approve button once an entry is ticked and writes the selection to the condition', async () => {
      const { wrapper, uacCondition } = setup({ projectComponents: twoActiveAndOneCrossedOut() })
      await flushPromises()

      await wrapper.findAll('[data-testId="project-components-checklist"] input[type="checkbox"]')[1].setValue(true)
      await flushPromises()

      expect(uacCondition.projectComponentIds).toEqual([ID_B])
      expect(positiveEmissions(wrapper)).toEqual([true, false])

      await wrapper.findAll('[data-testId="project-components-checklist"] input[type="checkbox"]')[1].setValue(false)
      await flushPromises()

      expect(uacCondition.projectComponentIds).toEqual([])
      expect(positiveEmissions(wrapper)).toEqual([true, false, true])
    })

    it('keeps the approve button disabled while the data amount is missing', async () => {
      const { wrapper } = setup({
        projectComponents: [{ _id: ID_A, name: 'Alpha', crossedOut: false }],
        condition: { dataAmount: undefined },
      })
      await flushPromises()

      expect(checkedIds(wrapper)).toEqual([ID_A])
      expect(positiveEmissions(wrapper)).toEqual([true])
    })

    it('ticks the stored ids that are still in the list', async () => {
      const { wrapper, uacCondition } = setup({
        projectComponents: twoActiveAndOneCrossedOut(),
        condition: { projectComponentIds: [ID_B, 'removed-id'] },
      })
      await flushPromises()

      expect(checkedIds(wrapper)).toEqual([ID_B])
      expect(uacCondition.projectComponentIds).toEqual([ID_B])
      expect(positiveEmissions(wrapper)).toEqual([false])
    })

    it('disables a crossed-out entry and keeps its tick', async () => {
      const { wrapper, uacCondition } = setup({
        projectComponents: twoActiveAndOneCrossedOut(),
        condition: { projectComponentIds: [ID_A, ID_C] },
      })
      await flushPromises()

      const crossedOut = checkboxes(wrapper)[2]
      expect(crossedOut.classes()).toContain('is-disabled')
      expect(checkboxes(wrapper)[0].classes()).not.toContain('is-disabled')
      expect(checkedIds(wrapper)).toEqual([ID_A, ID_C])
      expect(uacCondition.projectComponentIds).toEqual([ID_A, ID_C])
    })

    it('needs a tick on an entry that is not crossed out', async () => {
      const { wrapper } = setup({
        projectComponents: twoActiveAndOneCrossedOut(),
        condition: { projectComponentIds: [ID_C] },
      })
      await flushPromises()

      expect(checkedIds(wrapper)).toEqual([ID_C])
      expect(positiveEmissions(wrapper)).toEqual([true])
    })

    it('shows the ticks read-only without a default tick when disabled', async () => {
      const { wrapper } = setup({
        projectComponents: [{ _id: ID_A, name: 'Alpha', crossedOut: false }],
        isDisabled: true,
      })
      await flushPromises()

      expect(checkedIds(wrapper)).toEqual([])
      expect(checkboxes(wrapper).every((checkbox) => checkbox.classes().includes('is-disabled'))).toBe(true)
    })

    it('shows the stored ticks read-only when disabled', async () => {
      const { wrapper } = setup({
        projectComponents: twoActiveAndOneCrossedOut(),
        condition: { projectComponentIds: [ID_B] },
        isDisabled: true,
      })
      await flushPromises()

      expect(checkedIds(wrapper)).toEqual([ID_B])
      expect(checkboxes(wrapper).every((checkbox) => checkbox.classes().includes('is-disabled'))).toBe(true)
    })
  })

  // After "changed in the meantime" the page reloads the proposal and hands in a new condition object, while the
  // component instance stays. The checklist must then follow the reloaded state, not the refused ticks.
  describe('after the proposal is reloaded', () => {
    const ID_D = 'component-d'

    const reload = async (
      wrapper: VueWrapper,
      projectComponents: IProjectComponent[],
      condition: Partial<IConditionalApproval> = {},
    ) => {
      useProposalStore().currentProposal = { _id: 'proposal-id', projectComponents } as IProposal
      const uacCondition = {
        location: 'UKL',
        conditionReasoning: '',
        dataAmount: 10,
        ...condition,
      } as IConditionalApproval
      await wrapper.setProps({ uacCondition })
      await flushPromises()
      return uacCondition
    }

    it('drops ticks on entries that were crossed out or removed in the meantime', async () => {
      const { wrapper } = setup({
        projectComponents: [
          { _id: ID_A, name: 'Alpha', crossedOut: false },
          { _id: ID_B, name: 'Beta', crossedOut: false },
          { _id: ID_C, name: 'Gamma', crossedOut: false },
        ],
      })
      await flushPromises()
      const inputs = wrapper.findAll('[data-testId="project-components-checklist"] input[type="checkbox"]')
      await inputs[1].setValue(true)
      await inputs[2].setValue(true)
      await flushPromises()
      expect(checkedIds(wrapper)).toEqual([ID_B, ID_C])

      // FDPG crossed out Beta and removed Gamma; the location's stored answer has no ticks.
      const reloaded = await reload(wrapper, [
        { _id: ID_A, name: 'Alpha', crossedOut: false },
        { _id: ID_B, name: 'Beta', crossedOut: true },
        { _id: ID_D, name: 'Delta', crossedOut: false },
      ])

      expect(checkedIds(wrapper)).toEqual([])
      expect(reloaded.projectComponentIds).toEqual([])
      expect(positiveEmissions(wrapper).at(-1)).toBe(true)
    })

    it('takes the ticks stored in the reloaded answer', async () => {
      const { wrapper } = setup({
        projectComponents: twoActiveAndOneCrossedOut(),
        condition: { projectComponentIds: [ID_A] },
      })
      await flushPromises()

      const reloaded = await reload(wrapper, twoActiveAndOneCrossedOut(), { projectComponentIds: [ID_B, ID_C] })

      expect(checkedIds(wrapper)).toEqual([ID_B, ID_C])
      expect(reloaded.projectComponentIds).toEqual([ID_B, ID_C])
      expect(positiveEmissions(wrapper).at(-1)).toBe(false)
    })

    it('ticks the single remaining entry by default', async () => {
      const { wrapper } = setup({ projectComponents: twoActiveAndOneCrossedOut() })
      await flushPromises()
      await wrapper.findAll('[data-testId="project-components-checklist"] input[type="checkbox"]')[1].setValue(true)
      await flushPromises()

      const reloaded = await reload(wrapper, [
        { _id: ID_A, name: 'Alpha', crossedOut: false },
        { _id: ID_B, name: 'Beta', crossedOut: true },
      ])

      expect(checkedIds(wrapper)).toEqual([ID_A])
      expect(reloaded.projectComponentIds).toEqual([ID_A])
    })
  })
})
