import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import ElementPlus from 'element-plus'
import { AxiosError, AxiosHeaders } from 'axios'
import { ref } from 'vue'
import ProjectTodosConditionReview from '@/components/ProjectTodosConditionReview.vue'
import { useProposalStore } from '@/stores/proposal/proposal.store'
import { useAuthStore } from '@/stores/auth/auth.store'
import type { IConditionalApproval, IProjectComponent, IProposal } from '@/types/proposal.types'
import {
  CONDITION_ANSWER_SENT_KEY,
  CONDITION_ANSWER_SETTLE_KEY,
  type ConditionAnswerHooks,
  type ConditionReviewMode,
} from '@/types/diz-condition-approval.types'
import { BadRequestError } from '@/types/bad-request-error.enum'
import { Role } from '@/types/oidc.types'

const { leaveGuards, showErrorMessage } = vi.hoisted(() => ({
  leaveGuards: [] as Array<() => Promise<boolean> | boolean>,
  showErrorMessage: vi.fn(),
}))

vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRoute: vi.fn(() => ({ params: { id: 'proposal-id' } })),
  onBeforeRouteLeave: vi.fn((guard: () => Promise<boolean> | boolean) => {
    leaveGuards.push(guard)
  }),
}))

vi.mock('@/composables/use-notifications', () => ({
  default: () => ({ showErrorMessage, showSuccessMessage: vi.fn() }),
}))

// Each step listens for the tab closing; unmount every step so that one test's listener cannot answer another's
enableAutoUnmount(afterEach)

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
  autoSaveComponents?: boolean
  isAnswerSent?: boolean
}

const setup = ({
  projectComponents = [],
  condition = {},
  mode = 'full',
  isDraft = false,
  autoSaveComponents = false,
  isAnswerSent = false,
}: ISetupOptions = {}) => {
  const uacCondition = { location: 'UKL', conditionReasoning: '', dataAmount: 10, ...condition } as IConditionalApproval
  const answerSent = ref(isAnswerSent)
  const registerSettle = vi.fn<(hooks: ConditionAnswerHooks | undefined) => void>()
  const wrapper = mount(ProjectTodosConditionReview, {
    props: { uacCondition, mode, isDraft, autoSaveComponents },
    global: {
      plugins: [
        ElementPlus,
        createTestingPinia({
          createSpy: vi.fn,
          initialState: {
            Proposal: { currentProposal: { _id: 'proposal-id', projectComponents } as IProposal },
            auth: { singleKnownRole: Role.DizMember },
          },
        }),
      ],
      provide: {
        [CONDITION_ANSWER_SENT_KEY as symbol]: answerSent,
        [CONDITION_ANSWER_SETTLE_KEY as symbol]: registerSettle,
      },
      stubs: { FdpgTextEditor: true, FdpgFormItem: true, FdpgLabel: true, FdpgNumberInput: true },
    },
  })
  // The step's hooks as the page receives them
  const settleBeforeAnswer = (isAccept: boolean) => registerSettle.mock.calls[0][0]!.settleBeforeAnswer(isAccept)
  const answerFailed = () => registerSettle.mock.calls[0][0]!.answerFailed()
  return { wrapper, uacCondition, answerSent, registerSettle, settleBeforeAnswer, answerFailed }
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
    leaveGuards.length = 0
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

    it('full: everything is editable and there is no Save button or auto-save line', async () => {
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
      expect(wrapper.find('[data-testId="project-components-auto-save-hint"]').exists()).toBe(false)
      expect(wrapper.emitted('disableButton')).toContainEqual([{ value: false, button: 'negative' }])
    })

    it('readonly: nothing is editable, no default tick, no Save button and no auto-save', async () => {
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

    it('readonly: shows no auto-save line even when the page asks for auto-save', async () => {
      const { wrapper } = setup({
        projectComponents: twoActiveAndOneCrossedOut(),
        condition: storedAnswer,
        mode: 'readonly',
        autoSaveComponents: true,
      })
      await flushPromises()

      expect(wrapper.find('[data-testId="project-components-auto-save-hint"]').exists()).toBe(false)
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

  // Decision D6 (FDPG-48 follow-up, section 5.6): once the location has a positive answer, its ticks and numbers
  // save themselves through PUT /proposals/:id/location-project-components.
  describe('saving the components on change (D6)', () => {
    const storedAnswer = {
      dataAmount: 10,
      conditionReasoning: 'Condition',
      projectComponentIds: [ID_B],
      projectComponentDataAmounts: [{ projectComponentId: ID_B, dataAmount: 8 }],
    }
    const saveState = (wrapper: VueWrapper) => wrapper.find('[data-testId="project-components-save-state"]')
    const setupAutoSave = (options: ISetupOptions = {}) =>
      setup({
        projectComponents: twoActiveAndOneCrossedOut(),
        condition: storedAnswer,
        autoSaveComponents: true,
        ...options,
      })
    const advance = async (ms: number) => {
      await vi.advanceTimersByTimeAsync(ms)
      await flushPromises()
    }
    const axiosError = (status: number, errors: Array<{ code: string }> = []) =>
      new AxiosError('failed', String(status), undefined, undefined, {
        status,
        statusText: '',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { errors },
      })

    beforeEach(() => {
      vi.useFakeTimers()
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('shows the help line and no status before a change', async () => {
      const { wrapper } = setupAutoSave()
      await flushPromises()

      expect(wrapper.find('[data-testId="project-components-auto-save-hint"]').text()).toBe(
        'proposal.projectComponentsAutoSaveHint',
      )
      expect(saveState(wrapper).exists()).toBe(false)
      await advance(2000)
      expect(useProposalStore().setLocationProjectComponents).not.toHaveBeenCalled()
    })

    it('saves 1 s after the last change, once, with the ticked entries in list order', async () => {
      const { wrapper } = setupAutoSave()
      await flushPromises()
      const store = useProposalStore()

      await tick(wrapper, 0, true)
      await setAmount(wrapper, ID_A, 3)
      await advance(500)
      await setAmount(wrapper, ID_A, 4)
      await advance(999)
      expect(store.setLocationProjectComponents).not.toHaveBeenCalled()

      await advance(1)
      expect(store.setLocationProjectComponents).toHaveBeenCalledTimes(1)
      expect(store.setLocationProjectComponents).toHaveBeenCalledWith('proposal-id', [
        { projectComponentId: ID_A, dataAmount: 4 },
        { projectComponentId: ID_B, dataAmount: 8 },
      ])
    })

    it('does not save while a ticked entry has no valid number, then saves once it has one', async () => {
      const { wrapper } = setupAutoSave()
      await flushPromises()
      const store = useProposalStore()

      await tick(wrapper, 0, true)
      await advance(2000)
      expect(store.setLocationProjectComponents).not.toHaveBeenCalled()
      expect(saveState(wrapper).text()).toBe('proposal.projectComponentsNotSavedNumber')
      expect(saveState(wrapper).classes()).toContain('project-components-save-state--not-saved')

      await setAmount(wrapper, ID_A, 0)
      await advance(2000)
      await setAmount(wrapper, ID_A, 11)
      await advance(2000)
      expect(store.setLocationProjectComponents).not.toHaveBeenCalled()

      await setAmount(wrapper, ID_A, 2)
      expect(saveState(wrapper).exists()).toBe(false)
      await advance(1000)
      expect(store.setLocationProjectComponents).toHaveBeenCalledTimes(1)
      expect(saveState(wrapper).text()).toBe('proposal.projectComponentsSaved')
    })

    it('does not save a number above the stored total, even when an unsent total allows it', async () => {
      const { wrapper } = setupAutoSave()
      await flushPromises()

      totalInput(wrapper)?.vm.$emit('update:modelValue', 50)
      await flushPromises()
      await setAmount(wrapper, ID_B, 20)
      await advance(2000)

      expect(useProposalStore().setLocationProjectComponents).not.toHaveBeenCalled()
      expect(amountError(wrapper, ID_B).exists()).toBe(false)
      expect(saveState(wrapper).text()).toBe('proposal.projectComponentsNotSavedAboveTotal')
    })

    it('saves an untick after the delay', async () => {
      const { wrapper } = setupAutoSave({
        condition: {
          ...storedAnswer,
          projectComponentIds: [ID_A, ID_B],
          projectComponentDataAmounts: [
            { projectComponentId: ID_A, dataAmount: 3 },
            { projectComponentId: ID_B, dataAmount: 8 },
          ],
        },
      })
      await flushPromises()

      await tick(wrapper, 0, false)
      await advance(1000)

      expect(useProposalStore().setLocationProjectComponents).toHaveBeenCalledWith('proposal-id', [
        { projectComponentId: ID_B, dataAmount: 8 },
      ])
    })

    it('sends nothing when the untick leaves no active tick', async () => {
      const { wrapper } = setupAutoSave()
      await flushPromises()

      await tick(wrapper, 1, false)
      await advance(2000)

      expect(useProposalStore().setLocationProjectComponents).not.toHaveBeenCalled()
      expect(positiveEmissions(wrapper).at(-1)).toBe(true)
      expect(saveState(wrapper).text()).toBe('proposal.projectComponentsNotSavedNoTick')
    })

    it('sends nothing when a change is undone before the delay ends', async () => {
      const { wrapper } = setupAutoSave()
      await flushPromises()

      await setAmount(wrapper, ID_B, 9)
      await advance(500)
      await setAmount(wrapper, ID_B, 8)
      await advance(2000)

      expect(useProposalStore().setLocationProjectComponents).not.toHaveBeenCalled()
    })

    it('shows "Saving…", then "Saved", and does not reload the proposal', async () => {
      const { wrapper } = setupAutoSave()
      await flushPromises()
      const store = useProposalStore()
      let finishSave: () => void = () => {}
      vi.mocked(store.setLocationProjectComponents).mockImplementationOnce(
        () => new Promise<void>((resolve) => (finishSave = resolve)),
      )

      await setAmount(wrapper, ID_B, 9)
      await advance(1000)
      expect(saveState(wrapper).text()).toBe('proposal.projectComponentsSaving')

      finishSave()
      await flushPromises()
      expect(saveState(wrapper).text()).toBe('proposal.projectComponentsSaved')
      expect(store.setCurrentProposal).not.toHaveBeenCalled()

      // The next change hides "Saved" until it is sent
      await setAmount(wrapper, ID_B, 7)
      expect(saveState(wrapper).exists()).toBe(false)
    })

    it('sends a change made during a running save after that save', async () => {
      const { wrapper } = setupAutoSave()
      await flushPromises()
      const store = useProposalStore()
      let finishSave: () => void = () => {}
      vi.mocked(store.setLocationProjectComponents).mockImplementationOnce(
        () => new Promise<void>((resolve) => (finishSave = resolve)),
      )

      await setAmount(wrapper, ID_B, 9)
      await advance(1000)
      await setAmount(wrapper, ID_B, 7)
      await advance(1000)
      expect(store.setLocationProjectComponents).toHaveBeenCalledTimes(1)

      finishSave()
      await flushPromises()
      expect(store.setLocationProjectComponents).toHaveBeenCalledTimes(2)
      expect(store.setLocationProjectComponents).toHaveBeenLastCalledWith('proposal-id', [
        { projectComponentId: ID_B, dataAmount: 7 },
      ])
    })

    it('saves the stored value again when a change during a running save returns to it (60, 600, 60)', async () => {
      const { wrapper } = setupAutoSave({
        condition: {
          ...storedAnswer,
          dataAmount: 1000,
          projectComponentDataAmounts: [{ projectComponentId: ID_B, dataAmount: 60 }],
        },
      })
      await flushPromises()
      const store = useProposalStore()
      let finishSave: () => void = () => {}
      vi.mocked(store.setLocationProjectComponents).mockImplementationOnce(
        () => new Promise<void>((resolve) => (finishSave = resolve)),
      )

      await setAmount(wrapper, ID_B, 600)
      await advance(1000)
      // Back to the value stored before the running request
      await setAmount(wrapper, ID_B, 60)
      finishSave()
      await flushPromises()
      // The screen does not show what the server now holds
      expect(saveState(wrapper).exists()).toBe(false)

      await advance(1000)
      expect(store.setLocationProjectComponents).toHaveBeenCalledTimes(2)
      expect(store.setLocationProjectComponents).toHaveBeenLastCalledWith('proposal-id', [
        { projectComponentId: ID_B, dataAmount: 60 },
      ])
      expect(saveState(wrapper).text()).toBe('proposal.projectComponentsSaved')
    })

    it('sends a change whose delay ends during a running save right after that save', async () => {
      const { wrapper } = setupAutoSave()
      await flushPromises()
      const store = useProposalStore()
      let finishSave: () => void = () => {}
      vi.mocked(store.setLocationProjectComponents).mockImplementationOnce(
        () => new Promise<void>((resolve) => (finishSave = resolve)),
      )

      await setAmount(wrapper, ID_B, 9)
      await advance(1000)
      await setAmount(wrapper, ID_B, 7)
      await advance(1000)
      expect(saveState(wrapper).text()).toBe('proposal.projectComponentsSaving')

      finishSave()
      await flushPromises()
      expect(store.setLocationProjectComponents).toHaveBeenCalledTimes(2)
      expect(saveState(wrapper).text()).toBe('proposal.projectComponentsSaved')
    })

    it.each([
      [
        'the selection error',
        axiosError(400, [{ code: BadRequestError.ProjectComponentSelectionInvalid }]),
        'proposal.projectComponentsChangedMeanwhile',
      ],
      ['a 403', axiosError(403), 'proposal.componentAnswerNotChangeable'],
      ['any other error', new Error('network'), 'general.failedSubmit'],
    ])('maps %s and reloads the proposal', async (_label, error, message) => {
      const { wrapper } = setupAutoSave()
      await flushPromises()
      const store = useProposalStore()
      vi.mocked(store.setLocationProjectComponents).mockRejectedValueOnce(error)

      await setAmount(wrapper, ID_B, 9)
      await advance(1000)

      expect(showErrorMessage).toHaveBeenCalledWith(message)
      expect(store.setCurrentProposal).toHaveBeenCalledWith('proposal-id')
      expect(saveState(wrapper).exists()).toBe(false)
    })

    it('starts again from the reloaded answer after an error, without sending it back', async () => {
      const { wrapper } = setupAutoSave()
      await flushPromises()
      const store = useProposalStore()
      vi.mocked(store.setLocationProjectComponents).mockRejectedValueOnce(new Error('network'))

      await tick(wrapper, 0, true)
      await setAmount(wrapper, ID_A, 3)
      await advance(1000)
      // The page hands in the reloaded answer
      await wrapper.setProps({ uacCondition: { location: 'UKL', ...storedAnswer } as IConditionalApproval })
      await flushPromises()
      await advance(2000)

      expect(checkedIds(wrapper)).toEqual([ID_B])
      expect(store.setLocationProjectComponents).toHaveBeenCalledTimes(1)
    })

    it('sends a change still waiting for its delay when the page is left', async () => {
      const { wrapper } = setupAutoSave()
      await flushPromises()

      await setAmount(wrapper, ID_B, 9)
      expect(await leaveGuards[0]()).toBe(true)

      expect(useProposalStore().setLocationProjectComponents).toHaveBeenCalledWith('proposal-id', [
        { projectComponentId: ID_B, dataAmount: 9 },
      ])
    })

    it('sends a waiting change when the step closes under the DIZ role, and drops it under another role', async () => {
      const first = setupAutoSave()
      await flushPromises()
      await setAmount(first.wrapper, ID_B, 9)
      first.wrapper.unmount()
      await flushPromises()
      expect(useProposalStore().setLocationProjectComponents).toHaveBeenCalledTimes(1)

      vi.clearAllMocks()
      const second = setupAutoSave()
      await flushPromises()
      await setAmount(second.wrapper, ID_B, 9)
      useAuthStore().singleKnownRole = Role.FdpgMember
      second.wrapper.unmount()
      await advance(2000)
      expect(useProposalStore().setLocationProjectComponents).not.toHaveBeenCalled()
    })

    describe('changes that cannot save yet', () => {
      const confirm = vi.spyOn(window, 'confirm')
      const unload = () => {
        const event = new Event('beforeunload', { cancelable: true }) as BeforeUnloadEvent
        window.dispatchEvent(event)
        return event
      }

      beforeEach(() => {
        confirm.mockReset()
      })

      it.each([
        ['a new tick without a number', async (wrapper: VueWrapper) => tick(wrapper, 0, true)],
        [
          'a number above the stored total',
          async (wrapper: VueWrapper) => {
            totalInput(wrapper)?.vm.$emit('update:modelValue', 50)
            await flushPromises()
            await setAmount(wrapper, ID_B, 20)
          },
        ],
        ['unticking the last component', async (wrapper: VueWrapper) => tick(wrapper, 1, false)],
      ])('asks before leaving after %s, and stays when the user cancels', async (_label, change) => {
        const { wrapper } = setupAutoSave()
        await flushPromises()
        await change(wrapper)
        await advance(2000)

        confirm.mockReturnValueOnce(false)
        expect(await leaveGuards[0]()).toBe(false)
        expect(confirm).toHaveBeenCalledWith('proposal.projectComponentsNotSavedLeaveConfirm')
        confirm.mockReturnValueOnce(true)
        expect(await leaveGuards[0]()).toBe(true)
        expect(unload().defaultPrevented).toBe(true)
        expect(useProposalStore().setLocationProjectComponents).not.toHaveBeenCalled()
      })

      it('lets the page go without asking once the components are saved', async () => {
        const { wrapper } = setupAutoSave()
        await flushPromises()
        await setAmount(wrapper, ID_B, 9)
        await advance(1000)

        expect(await leaveGuards[0]()).toBe(true)
        expect(confirm).not.toHaveBeenCalled()
        expect(unload().defaultPrevented).toBe(false)
      })

      it('waits for a running save before the page is left, then lets it go without asking', async () => {
        const { wrapper } = setupAutoSave()
        await flushPromises()
        const store = useProposalStore()
        let finishSave: () => void = () => {}
        vi.mocked(store.setLocationProjectComponents).mockImplementationOnce(
          () => new Promise<void>((resolve) => (finishSave = resolve)),
        )
        await setAmount(wrapper, ID_B, 9)
        await advance(1000)

        let left: boolean | undefined
        void Promise.resolve(leaveGuards[0]()).then((result) => (left = result))
        await flushPromises()
        expect(left).toBeUndefined()

        finishSave()
        await flushPromises()
        expect(left).toBe(true)
        expect(confirm).not.toHaveBeenCalled()
      })

      it('asks the browser when the tab closes while a save is waiting, and sends it', async () => {
        const { wrapper } = setupAutoSave()
        await flushPromises()
        await setAmount(wrapper, ID_B, 9)

        expect(unload().defaultPrevented).toBe(true)
        await flushPromises()
        expect(useProposalStore().setLocationProjectComponents).toHaveBeenCalledWith('proposal-id', [
          { projectComponentId: ID_B, dataAmount: 9 },
        ])
      })

      it('asks the browser when the tab closes while a save is running', async () => {
        const { wrapper } = setupAutoSave()
        await flushPromises()
        vi.mocked(useProposalStore().setLocationProjectComponents).mockImplementationOnce(
          () => new Promise<void>(() => {}),
        )
        await setAmount(wrapper, ID_B, 9)
        await advance(1000)

        expect(unload().defaultPrevented).toBe(true)
      })
    })

    describe('before the step sends the answer', () => {
      const slowSave = () => {
        let finishSave: () => void = () => {}
        vi.mocked(useProposalStore().setLocationProjectComponents).mockImplementationOnce(
          () => new Promise<void>((resolve) => (finishSave = resolve)),
        )
        return () => finishSave()
      }

      it('drops a change still waiting for its delay before ✓, which sends it with the answer', async () => {
        const { wrapper, settleBeforeAnswer } = setupAutoSave()
        await flushPromises()
        await setAmount(wrapper, ID_B, 9)

        expect(await settleBeforeAnswer(true)).toEqual([{ projectComponentId: ID_B, dataAmount: 9 }])
        await advance(2000)
        expect(useProposalStore().setLocationProjectComponents).not.toHaveBeenCalled()
      })

      it('waits for a running save before ✓', async () => {
        const { wrapper, settleBeforeAnswer } = setupAutoSave()
        await flushPromises()
        const finishSave = slowSave()
        await setAmount(wrapper, ID_B, 9)
        await advance(1000)

        let isSettled = false
        void settleBeforeAnswer(true).then(() => (isSettled = true))
        await flushPromises()
        expect(isSettled).toBe(false)

        finishSave()
        await flushPromises()
        expect(isSettled).toBe(true)
      })

      it('does not send a change queued behind a running save before ✓; ✓ returns it to send it itself', async () => {
        const { wrapper, settleBeforeAnswer } = setupAutoSave()
        await flushPromises()
        const store = useProposalStore()
        const finishSave = slowSave()
        await setAmount(wrapper, ID_B, 9)
        await advance(1000)
        // Its delay ends while the first save runs, so it is queued behind it
        await setAmount(wrapper, ID_B, 7)
        await advance(1000)

        const settled = settleBeforeAnswer(true)
        finishSave()
        expect(await settled).toEqual([{ projectComponentId: ID_B, dataAmount: 7 }])
        await advance(2000)
        expect(store.setLocationProjectComponents).toHaveBeenCalledTimes(1)
        expect(store.setLocationProjectComponents).toHaveBeenCalledWith('proposal-id', [
          { projectComponentId: ID_B, dataAmount: 9 },
        ])
      })

      it('takes no component change and saves nothing from the click on ✓ until ✓ fails', async () => {
        const { wrapper, settleBeforeAnswer } = setupAutoSave()
        await flushPromises()

        await settleBeforeAnswer(true)
        await flushPromises()
        expect(checkboxes(wrapper).every((checkbox) => checkbox.classes().includes('is-disabled'))).toBe(true)
        expect(amountInput(wrapper, ID_B)?.props('readonly')).toBe(true)
        // A change that still reaches the step (for example, typed before the inputs locked) arms no save
        await setAmount(wrapper, ID_B, 5)
        await advance(2000)
        expect(useProposalStore().setLocationProjectComponents).not.toHaveBeenCalled()
      })

      it('saves a change that ✓ was to carry when ✓ fails without a reload', async () => {
        const { wrapper, settleBeforeAnswer, answerFailed } = setupAutoSave()
        await flushPromises()
        const store = useProposalStore()
        await setAmount(wrapper, ID_B, 9)
        await settleBeforeAnswer(true)

        answerFailed()
        await flushPromises()
        expect(store.setLocationProjectComponents).toHaveBeenCalledTimes(1)
        expect(store.setLocationProjectComponents).toHaveBeenCalledWith('proposal-id', [
          { projectComponentId: ID_B, dataAmount: 9 },
        ])
        expect(saveState(wrapper).text()).toBe('proposal.projectComponentsSaved')
        expect(checkboxes(wrapper)[0].classes()).not.toContain('is-disabled')
        expect(amountInput(wrapper, ID_B)?.props('readonly')).toBe(false)
      })

      it('shows "Not saved" for a change that cannot be saved when ✓ fails', async () => {
        const { wrapper, settleBeforeAnswer, answerFailed } = setupAutoSave()
        await flushPromises()
        await tick(wrapper, 0, true)
        await settleBeforeAnswer(true)

        answerFailed()
        await advance(2000)
        expect(useProposalStore().setLocationProjectComponents).not.toHaveBeenCalled()
        expect(saveState(wrapper).text()).toBe('proposal.projectComponentsNotSavedNumber')
      })

      it('sends nothing when ✓ fails with the stored state on screen', async () => {
        const { settleBeforeAnswer, answerFailed } = setupAutoSave()
        await flushPromises()
        await settleBeforeAnswer(true)

        answerFailed()
        await advance(2000)
        expect(useProposalStore().setLocationProjectComponents).not.toHaveBeenCalled()
      })

      it('sends a change still waiting for its delay before ✗, because the decline may be cancelled', async () => {
        const { wrapper, settleBeforeAnswer } = setupAutoSave()
        await flushPromises()
        await setAmount(wrapper, ID_B, 9)

        expect(await settleBeforeAnswer(false)).toBeUndefined()
        expect(useProposalStore().setLocationProjectComponents).toHaveBeenCalledTimes(1)
        await advance(2000)
        expect(useProposalStore().setLocationProjectComponents).toHaveBeenCalledTimes(1)
        expect(amountInput(wrapper, ID_B)?.props('readonly')).toBe(false)
      })

      it('settles without an error when the save and the reload after it both fail', async () => {
        const { wrapper, settleBeforeAnswer } = setupAutoSave()
        await flushPromises()
        const store = useProposalStore()
        vi.mocked(store.setLocationProjectComponents).mockRejectedValueOnce(new Error('network'))
        vi.mocked(store.setCurrentProposal).mockRejectedValueOnce(new Error('network'))
        await setAmount(wrapper, ID_B, 9)

        await expect(settleBeforeAnswer(false)).resolves.toBeUndefined()
        expect(showErrorMessage).toHaveBeenCalledWith('general.failedSubmit')
        expect(store.setCurrentProposal).toHaveBeenCalledTimes(1)
      })

      it('registers itself with the page and removes itself when it closes', async () => {
        const { wrapper, registerSettle } = setupAutoSave()
        await flushPromises()
        expect(registerSettle).toHaveBeenCalledWith({
          settleBeforeAnswer: expect.any(Function),
          answerFailed: expect.any(Function),
        })

        wrapper.unmount()
        expect(registerSettle).toHaveBeenLastCalledWith(undefined)
      })
    })
  })

  // Section 5.6: the first answer (no positive answer yet) asks before the page is left unsent.
  describe('leave warning', () => {
    const confirm = vi.spyOn(window, 'confirm')

    beforeEach(() => {
      confirm.mockReset()
    })

    const unload = () => {
      const event = new Event('beforeunload', { cancelable: true }) as BeforeUnloadEvent
      window.dispatchEvent(event)
      return event
    }

    it('lets the page go without asking when nothing changed', async () => {
      setup({ projectComponents: twoActiveAndOneCrossedOut() })
      await flushPromises()

      expect(await leaveGuards[0]()).toBe(true)
      expect(confirm).not.toHaveBeenCalled()
      expect(unload().defaultPrevented).toBe(false)
    })

    it('does not count the default tick of a single entry as a change', async () => {
      const { wrapper } = setup({ projectComponents: [{ _id: ID_A, name: 'Alpha', crossedOut: false }] })
      await flushPromises()

      expect(checkedIds(wrapper)).toEqual([ID_A])
      expect(await leaveGuards[0]()).toBe(true)
      expect(confirm).not.toHaveBeenCalled()
    })

    it.each([
      ['a tick', async (wrapper: VueWrapper) => tick(wrapper, 0, true)],
      [
        'the total',
        async (wrapper: VueWrapper) => {
          totalInput(wrapper)?.vm.$emit('update:modelValue', 20)
          await flushPromises()
        },
      ],
      [
        'the condition text',
        async (wrapper: VueWrapper) => {
          wrapper.findComponent({ name: 'FdpgTextEditor' }).vm.$emit('update:modelValue', '<p>New</p>')
          await flushPromises()
        },
      ],
    ])('asks before leaving after a change of %s, and stays when the user cancels', async (_label, change) => {
      const { wrapper } = setup({ projectComponents: twoActiveAndOneCrossedOut() })
      await flushPromises()
      await change(wrapper)

      confirm.mockReturnValueOnce(false)
      expect(await leaveGuards[0]()).toBe(false)
      expect(confirm).toHaveBeenCalledWith('proposal.unsentAnswerLeaveConfirm')
      confirm.mockReturnValueOnce(true)
      expect(await leaveGuards[0]()).toBe(true)
      expect(unload().defaultPrevented).toBe(true)
    })

    it('lets the header role switch through without asking, and sends no waiting change', async () => {
      const { wrapper } = setup({ projectComponents: twoActiveAndOneCrossedOut() })
      await flushPromises()
      await tick(wrapper, 0, true)

      // The header switches the role first, then leaves the page
      useAuthStore().singleKnownRole = Role.Researcher
      expect(await leaveGuards[0]()).toBe(true)
      expect(confirm).not.toHaveBeenCalled()
      expect(useProposalStore().setLocationProjectComponents).not.toHaveBeenCalled()
    })

    it('does not ask once the answer was sent', async () => {
      const { wrapper, answerSent } = setup({ projectComponents: twoActiveAndOneCrossedOut() })
      await flushPromises()
      await tick(wrapper, 0, true)

      answerSent.value = true
      expect(await leaveGuards[0]()).toBe(true)
      expect(confirm).not.toHaveBeenCalled()
      expect(unload().defaultPrevented).toBe(false)
    })

    it.each([
      ['with auto-save (an answer exists)', { autoSaveComponents: true }],
      ['in mode readonly', { mode: 'readonly' as ConditionReviewMode }],
    ])('does not ask %s', async (_label, options) => {
      const { wrapper } = setup({
        projectComponents: twoActiveAndOneCrossedOut(),
        condition: {
          projectComponentIds: [ID_B],
          projectComponentDataAmounts: [{ projectComponentId: ID_B, dataAmount: 8 }],
        },
        ...options,
      })
      await flushPromises()
      totalInput(wrapper)?.vm.$emit('update:modelValue', 20)
      await flushPromises()

      expect(await leaveGuards[0]()).toBe(true)
      expect(confirm).not.toHaveBeenCalled()
      expect(unload().defaultPrevented).toBe(false)
    })

    it('stops listening for the tab closing once the step is gone', async () => {
      const { wrapper } = setup({ projectComponents: twoActiveAndOneCrossedOut() })
      await flushPromises()
      await tick(wrapper, 0, true)
      wrapper.unmount()

      expect(unload().defaultPrevented).toBe(false)
    })
  })
})
