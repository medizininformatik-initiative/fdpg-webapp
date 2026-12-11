import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import ElementPlus from 'element-plus'
import ProjectTodosConditionReview from '@/components/ProjectTodosConditionReview.vue'
import { useProposalStore } from '@/stores/proposal/proposal.store'
import type { IConditionalApproval, IProjectComponent, IProposal } from '@/types/proposal.types'
import type { ConditionReviewMode } from '@/types/diz-condition-approval.types'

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
  mode?: ConditionReviewMode
  isDraft?: boolean
}

const setup = ({ projectComponents = [], condition = {}, mode = 'full', isDraft = false }: ISetupOptions = {}) => {
  const uacCondition = { location: 'UKL', conditionReasoning: '', dataAmount: 10, ...condition } as IConditionalApproval
  const wrapper = mount(ProjectTodosConditionReview, {
    props: { uacCondition, mode, isDraft },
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

const amountInputs = (wrapper: VueWrapper) => wrapper.findAllComponents({ name: 'FdpgNumberInput' })
const amountInput = (wrapper: VueWrapper, id: string) =>
  amountInputs(wrapper).find((input) => input.attributes('data-testid') === 'input__projectComponentDataAmount__' + id)
const totalInput = (wrapper: VueWrapper) =>
  amountInputs(wrapper).find((input) => input.attributes('data-testid') === 'input__dataVolume')
const setAmount = async (wrapper: VueWrapper, id: string, value: number | undefined) => {
  amountInput(wrapper, id)?.vm.$emit('update:modelValue', value)
  await flushPromises()
}
const amountError = (wrapper: VueWrapper, id: string) =>
  wrapper.find(`[data-testId="error__projectComponentDataAmount__${id}"]`)
const tick = async (wrapper: VueWrapper, index: number, value: boolean) => {
  await wrapper.findAll('[data-testId="project-components-checklist"] input[type="checkbox"]')[index].setValue(value)
  await flushPromises()
}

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

    it('ticks a single entry by default with an empty number and keeps the approve button disabled', async () => {
      const { wrapper, uacCondition } = setup({
        projectComponents: [
          { _id: ID_A, name: 'Alpha', crossedOut: false },
          { _id: ID_C, name: 'Gamma', crossedOut: true },
        ],
      })
      await flushPromises()

      expect(checkedIds(wrapper)).toEqual([ID_A])
      expect(amountInputs(wrapper).map((input) => input.attributes('data-testid'))).toEqual([
        'input__projectComponentDataAmount__' + ID_A,
        'input__dataVolume',
      ])
      expect(uacCondition.projectComponentIds).toEqual([ID_A])
      expect(positiveEmissions(wrapper)).toEqual([true])

      await setAmount(wrapper, ID_A, 7)

      expect(uacCondition.projectComponentDataAmounts).toEqual([{ projectComponentId: ID_A, dataAmount: 7 }])
      expect(positiveEmissions(wrapper)).toEqual([true, false])
    })

    it('ticks nothing by default with several entries and shows no number input', async () => {
      const { wrapper, uacCondition } = setup({ projectComponents: twoActiveAndOneCrossedOut() })
      await flushPromises()

      expect(checkedIds(wrapper)).toEqual([])
      expect(amountInput(wrapper, ID_A)).toBeUndefined()
      expect(amountInput(wrapper, ID_B)).toBeUndefined()
      expect(uacCondition.projectComponentIds).toEqual([])
      expect(uacCondition.projectComponentDataAmounts).toEqual([])
      expect(positiveEmissions(wrapper)).toEqual([true])
      ;(wrapper.vm as unknown as { onValidate: (field: string, valid: boolean) => void }).onValidate('dataVolume', true)
      expect(positiveEmissions(wrapper)).toEqual([true, true])
    })

    it('adds an empty number input when an entry is ticked and needs a number before approving', async () => {
      const { wrapper, uacCondition } = setup({ projectComponents: twoActiveAndOneCrossedOut() })
      await flushPromises()

      await tick(wrapper, 1, true)

      expect(amountInput(wrapper, ID_B)).toBeDefined()
      expect(amountInput(wrapper, ID_B)?.attributes('modelvalue')).toBeUndefined()
      expect(uacCondition.projectComponentIds).toEqual([ID_B])
      expect(positiveEmissions(wrapper)).toEqual([true])

      await setAmount(wrapper, ID_B, 4)

      expect(uacCondition.projectComponentDataAmounts).toEqual([{ projectComponentId: ID_B, dataAmount: 4 }])
      expect(positiveEmissions(wrapper)).toEqual([true, false])
    })

    it('removes the input and its number when the entry is unticked; ticking again starts empty', async () => {
      const { wrapper, uacCondition } = setup({ projectComponents: twoActiveAndOneCrossedOut() })
      await flushPromises()
      await tick(wrapper, 1, true)
      await setAmount(wrapper, ID_B, 4)

      await tick(wrapper, 1, false)

      expect(amountInput(wrapper, ID_B)).toBeUndefined()
      expect(uacCondition.projectComponentIds).toEqual([])
      expect(uacCondition.projectComponentDataAmounts).toEqual([])
      expect(positiveEmissions(wrapper).at(-1)).toBe(true)

      await tick(wrapper, 1, true)

      expect(amountInput(wrapper, ID_B)?.attributes('modelvalue')).toBeUndefined()
      expect(positiveEmissions(wrapper).at(-1)).toBe(true)
    })

    it('hands the entries to the condition in the order of the list', async () => {
      const { wrapper, uacCondition } = setup({ projectComponents: twoActiveAndOneCrossedOut() })
      await flushPromises()
      await tick(wrapper, 1, true)
      await setAmount(wrapper, ID_B, 4)
      await tick(wrapper, 0, true)
      await setAmount(wrapper, ID_A, 6)

      expect(uacCondition.projectComponentIds).toEqual([ID_A, ID_B])
      expect(uacCondition.projectComponentDataAmounts).toEqual([
        { projectComponentId: ID_A, dataAmount: 6 },
        { projectComponentId: ID_B, dataAmount: 4 },
      ])
    })

    it.each([
      ['above the total', 11, 'proposal.projectComponentDataAmountAboveTotal'],
      ['0', 0, 'general.requiredField'],
      ['a fraction', 1.5, 'general.requiredField'],
    ])('refuses a number %s with a message', async (_label, value, message) => {
      const { wrapper } = setup({
        projectComponents: twoActiveAndOneCrossedOut(),
        condition: {
          projectComponentIds: [ID_A],
          projectComponentDataAmounts: [{ projectComponentId: ID_A, dataAmount: 5 }],
        },
      })
      await flushPromises()
      expect(positiveEmissions(wrapper)).toEqual([false])
      expect(amountError(wrapper, ID_A).exists()).toBe(false)

      await setAmount(wrapper, ID_A, value)

      expect(amountError(wrapper, ID_A).text()).toBe(message)
      expect(positiveEmissions(wrapper)).toEqual([false, true])
    })

    it('accepts a number equal to the total', async () => {
      const { wrapper } = setup({
        projectComponents: twoActiveAndOneCrossedOut(),
        condition: { projectComponentIds: [ID_A] },
      })
      await flushPromises()

      await setAmount(wrapper, ID_A, 10)

      expect(amountError(wrapper, ID_A).exists()).toBe(false)
      expect(positiveEmissions(wrapper).at(-1)).toBe(false)
    })

    it('keeps the approve button disabled while the data amount is missing', async () => {
      const { wrapper } = setup({
        projectComponents: [{ _id: ID_A, name: 'Alpha', crossedOut: false }],
        condition: { dataAmount: undefined },
      })
      await flushPromises()
      await setAmount(wrapper, ID_A, 3)

      expect(checkedIds(wrapper)).toEqual([ID_A])
      expect(positiveEmissions(wrapper).at(-1)).toBe(true)
    })

    it('starts from the stored ticks and numbers that are still in the list', async () => {
      const { wrapper, uacCondition } = setup({
        projectComponents: twoActiveAndOneCrossedOut(),
        condition: {
          projectComponentIds: [ID_B, 'removed-id'],
          projectComponentDataAmounts: [
            { projectComponentId: ID_B, dataAmount: 8 },
            { projectComponentId: 'removed-id', dataAmount: 2 },
          ],
        },
      })
      await flushPromises()

      expect(checkedIds(wrapper)).toEqual([ID_B])
      expect(amountInput(wrapper, ID_B)?.attributes('modelvalue')).toBe('8')
      expect(uacCondition.projectComponentIds).toEqual([ID_B])
      expect(uacCondition.projectComponentDataAmounts).toEqual([{ projectComponentId: ID_B, dataAmount: 8 }])
      expect(positiveEmissions(wrapper)).toEqual([false])
    })

    it('shows empty inputs for stored ticks without numbers (answers given before the numbers existed)', async () => {
      const { wrapper } = setup({
        projectComponents: twoActiveAndOneCrossedOut(),
        condition: { projectComponentIds: [ID_A, ID_B] },
      })
      await flushPromises()

      expect(checkedIds(wrapper)).toEqual([ID_A, ID_B])
      expect(amountInput(wrapper, ID_A)?.attributes('modelvalue')).toBeUndefined()
      expect(amountInput(wrapper, ID_B)?.attributes('modelvalue')).toBeUndefined()
      expect(positiveEmissions(wrapper)).toEqual([true])
    })

    it('disables a crossed-out entry and keeps its tick and number', async () => {
      const { wrapper, uacCondition } = setup({
        projectComponents: twoActiveAndOneCrossedOut(),
        condition: {
          projectComponentIds: [ID_A, ID_C],
          projectComponentDataAmounts: [
            { projectComponentId: ID_A, dataAmount: 1 },
            { projectComponentId: ID_C, dataAmount: 2 },
          ],
        },
      })
      await flushPromises()

      const crossedOut = checkboxes(wrapper)[2]
      expect(crossedOut.classes()).toContain('is-disabled')
      expect(checkboxes(wrapper)[0].classes()).not.toContain('is-disabled')
      expect(checkedIds(wrapper)).toEqual([ID_A, ID_C])
      expect(uacCondition.projectComponentIds).toEqual([ID_A, ID_C])
      expect(uacCondition.projectComponentDataAmounts).toEqual([
        { projectComponentId: ID_A, dataAmount: 1 },
        { projectComponentId: ID_C, dataAmount: 2 },
      ])
    })

    it('needs a tick on an entry that is not crossed out', async () => {
      const { wrapper } = setup({
        projectComponents: twoActiveAndOneCrossedOut(),
        condition: {
          projectComponentIds: [ID_C],
          projectComponentDataAmounts: [{ projectComponentId: ID_C, dataAmount: 2 }],
        },
      })
      await flushPromises()

      expect(checkedIds(wrapper)).toEqual([ID_C])
      expect(positiveEmissions(wrapper)).toEqual([true])
    })
  })

  describe('modes', () => {
    const storedAnswer = {
      projectComponentIds: [ID_B],
      projectComponentDataAmounts: [{ projectComponentId: ID_B, dataAmount: 8 }],
      conditionReasoning: 'Condition',
    }
    const textEditor = (wrapper: VueWrapper) => wrapper.findComponent({ name: 'FdpgTextEditor' })

    it('full: everything is editable and there is no Save button', async () => {
      const { wrapper } = setup({
        projectComponents: twoActiveAndOneCrossedOut(),
        condition: storedAnswer,
        isDraft: true,
      })
      await flushPromises()

      expect(textEditor(wrapper).props('disabled')).toBe(false)
      expect(totalInput(wrapper)?.props('readonly')).toBe(false)
      expect(amountInput(wrapper, ID_B)?.props('readonly')).toBe(false)
      expect(checkboxes(wrapper)[0].classes()).not.toContain('is-disabled')
      expect(wrapper.find('[data-testId="button__saveProjectComponents"]').exists()).toBe(false)
      expect(wrapper.emitted('disableButton')).toContainEqual([{ value: false, button: 'negative' }])
    })

    it('componentsOnly: condition text and total are read-only, ticks and numbers editable, Save emits', async () => {
      const { wrapper } = setup({
        projectComponents: twoActiveAndOneCrossedOut(),
        condition: storedAnswer,
        mode: 'componentsOnly',
        isDraft: true,
      })
      await flushPromises()

      expect(textEditor(wrapper).props('disabled')).toBe(true)
      expect(totalInput(wrapper)?.props('readonly')).toBe(true)
      expect(amountInput(wrapper, ID_B)?.props('readonly')).toBe(false)
      expect(checkboxes(wrapper)[0].classes()).not.toContain('is-disabled')
      expect(wrapper.emitted('disableButton')).toContainEqual([{ value: true, button: 'negative' }])

      await tick(wrapper, 0, true)
      const save = wrapper.find('[data-testId="button__saveProjectComponents"]')
      expect(save.attributes('disabled')).toBeDefined()

      await setAmount(wrapper, ID_A, 3)
      expect(save.attributes('disabled')).toBeUndefined()
      await save.trigger('click')

      expect(wrapper.emitted('saveComponents')).toEqual([
        [
          [
            { projectComponentId: ID_A, dataAmount: 3 },
            { projectComponentId: ID_B, dataAmount: 8 },
          ],
        ],
      ])
    })

    it('componentsOnly: a number above the stored total disables Save', async () => {
      const { wrapper } = setup({
        projectComponents: twoActiveAndOneCrossedOut(),
        condition: storedAnswer,
        mode: 'componentsOnly',
      })
      await flushPromises()

      await setAmount(wrapper, ID_B, 11)

      expect(wrapper.find('[data-testId="button__saveProjectComponents"]').attributes('disabled')).toBeDefined()
      expect(amountError(wrapper, ID_B).text()).toBe('proposal.projectComponentDataAmountAboveTotal')
    })

    it('readonly: nothing is editable, no default tick and no Save button', async () => {
      const { wrapper } = setup({
        projectComponents: [{ _id: ID_A, name: 'Alpha', crossedOut: false }],
        mode: 'readonly',
        isDraft: true,
      })
      await flushPromises()

      expect(checkedIds(wrapper)).toEqual([])
      expect(checkboxes(wrapper).every((checkbox) => checkbox.classes().includes('is-disabled'))).toBe(true)
      expect(textEditor(wrapper).props('disabled')).toBe(true)
      expect(totalInput(wrapper)?.props('readonly')).toBe(true)
      expect(wrapper.find('[data-testId="button__saveProjectComponents"]').exists()).toBe(false)
      expect(wrapper.emitted('disableButton')).toContainEqual([{ value: true, button: 'negative' }])
    })

    it('readonly: shows the stored ticks and numbers', async () => {
      const { wrapper } = setup({
        projectComponents: twoActiveAndOneCrossedOut(),
        condition: storedAnswer,
        mode: 'readonly',
      })
      await flushPromises()

      expect(checkedIds(wrapper)).toEqual([ID_B])
      expect(checkboxes(wrapper).every((checkbox) => checkbox.classes().includes('is-disabled'))).toBe(true)
      expect(amountInput(wrapper, ID_B)?.attributes('modelvalue')).toBe('8')
      expect(amountInput(wrapper, ID_B)?.props('readonly')).toBe(true)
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

      const reloaded = await reload(wrapper, twoActiveAndOneCrossedOut(), {
        projectComponentIds: [ID_B, ID_C],
        projectComponentDataAmounts: [
          { projectComponentId: ID_B, dataAmount: 2 },
          { projectComponentId: ID_C, dataAmount: 3 },
        ],
      })

      expect(checkedIds(wrapper)).toEqual([ID_B, ID_C])
      expect(reloaded.projectComponentIds).toEqual([ID_B, ID_C])
      expect(reloaded.projectComponentDataAmounts).toEqual([
        { projectComponentId: ID_B, dataAmount: 2 },
        { projectComponentId: ID_C, dataAmount: 3 },
      ])
      expect(amountInput(wrapper, ID_B)?.attributes('modelvalue')).toBe('2')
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
