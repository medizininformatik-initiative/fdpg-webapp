import { createTestingPinia } from '@pinia/testing'
import DizMemberDetailsApplicationForm from '../Proposals/Details/DizMemberDetailsApplicationForm.vue'
import { shallowMount } from '@vue/test-utils'
import { useProposalStore } from '@/stores/proposal/proposal.store'
import { useCommentStore } from '@/stores/comment/comment.store'
import type { MockedObject } from 'vitest'
import useNotifications from '@/composables/use-notifications'
import { mockProposal } from '@/mocks/proposal.mock'
import { LocationState, ProposalStatus, type IConditionalApproval, type IProposal } from '@/types/proposal.types'
import ProjectDMSOverview from '@/components/DataDelivery/ProjectDMSOverview.vue'
import ProjectComponents from '@/components/ProjectComponents.vue'
import ProjectTodos from '@/components/ProjectTodos.vue'
import DeclineDialog from '@/components/DeclineDialog.vue'
import DIZDetailSection from '@/components/DIZDetailSection.vue'
import type { IProjectTodo } from '@/types/project-todo.interface'
import { BadRequestError } from '@/types/bad-request-error.enum'
import {
  CONDITION_ANSWER_SENT_KEY,
  CONDITION_ANSWER_SETTLE_KEY,
  type ConditionAnswerHooks,
} from '@/types/diz-condition-approval.types'
import { AxiosError, type AxiosResponse } from 'axios'
import { flushPromises } from '@vue/test-utils'
import { useRouter } from 'vue-router'
import type { IButtonConfig } from '@/types/button-config.interface'
import { RouteName } from '@/types/route-name.enum'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('vue-i18n', () => ({
  createI18n: vi.fn(),
  useI18n: vi.fn().mockImplementation(() => ({
    t: vi.fn().mockImplementation((key: string) => key),
  })),
}))

vi.mock('@/plugins/i18n', () => ({
  i18n: {
    global: {
      t: vi.fn().mockReturnValue('Test'),
    },
  },
}))

vi.mock('vue-router', () => {
  const pushMock = vi.fn()
  return {
    createRouter: vi.fn().mockImplementation(() => ({ beforeEach: vi.fn() })),
    createWebHistory: vi.fn(),
    useRoute: vi.fn().mockReturnValue({ query: { anchor: 'anchorId' }, params: { id: 'proposalId' } }),
    useRouter: vi.fn(() => ({
      push: pushMock,
    })),
  }
})

vi.mock('@/composables/use-notifications', () => ({
  default: vi.fn().mockReturnValue({
    showSuccessMessage: vi.fn(),
    showErrorMessage: vi.fn(),
  }),
}))

vi.mock('@/validations', () => ({
  maxLengthValidationFunc: vi.fn().mockReturnValue({ validator: (_rule: any, _value: any, cb: any) => cb() }),
  numberValidationFunc: vi.fn().mockReturnValue({ validator: (_rule: any, _value: any, cb: any) => cb() }),
  requiredValidationFunc: vi.fn().mockReturnValue({ validator: (_rule: any, _value: any, cb: any) => cb() }),
  specialCharactersValidationFunc: vi.fn().mockReturnValue({ validator: (_rule: any, _value: any, cb: any) => cb() }),
}))

const mountComponent = (withPinia = true) => {
  const plugins: any[] = withPinia ? [createTestingPinia()] : []
  return shallowMount(DizMemberDetailsApplicationForm, {
    global: {
      plugins,
      stubs: {
        'el-container': false,
      },
    },
    props: {},
  })
}

describe('DizMemberDetails', () => {
  let wrapper: ReturnType<typeof mountComponent>
  let proposalStore: MockedObject<ReturnType<typeof useProposalStore>>
  let commentStore: MockedObject<ReturnType<typeof useCommentStore>>

  const { showSuccessMessage, showErrorMessage } = useNotifications()

  let proposal: IProposal

  beforeEach(() => {
    vi.clearAllMocks()

    createTestingPinia()
    proposal = JSON.parse(JSON.stringify(mockProposal))
    proposalStore = vi.mocked(useProposalStore())
    commentStore = vi.mocked(useCommentStore())
    proposalStore.setCurrentProposal.mockResolvedValueOnce(proposal)
    proposalStore.currentProposal = proposal

    wrapper = mountComponent(false) as any
  })

  describe('In any case', () => {
    let proposal: IProposal

    it('renders', () => {
      expect(wrapper).toBeTruthy()
    })

    beforeEach(() => {
      vi.clearAllMocks()

      createTestingPinia()
      proposal = JSON.parse(JSON.stringify(mockProposal))

      proposalStore = vi.mocked(useProposalStore())
      commentStore = vi.mocked(useCommentStore())
      proposalStore.currentProposal = proposal
      proposalStore.setCurrentProposal.mockResolvedValueOnce(proposal)

      wrapper = mountComponent(false) as any
    })

    it('sets the currentProposal', () => {
      expect(proposalStore.setCurrentProposal).toHaveBeenCalledWith('proposalId')
    })

    describe('Handling of top bar buttons', () => {
      it('opens the proposal', () => {
        const router = useRouter()
        const detailTopBar = wrapper.findComponent({ name: 'DetailTopBar' })
        const buttonProps = detailTopBar.props('buttons') as IButtonConfig[]
        const openButton = buttonProps.find((button) => button.label === 'proposal.toTheRequest')
        openButton?.action()

        expect(router.push).toHaveBeenCalledWith({ name: RouteName.ReviewProposal, params: { id: 'proposalId' } })
      })
    })
  })

  describe('Project components', () => {
    const ID_A = 'component-a'

    // The page builds its todos when the current proposal changes, so the proposal is set after mounting.
    const mountWithAnswer = async (answer: Partial<IProposal>, locationStatus = LocationState.UacApproved) => {
      const proposalWithAnswer: IProposal = {
        ...JSON.parse(JSON.stringify(mockProposal)),
        status: ProposalStatus.LocationCheck,
        locationStatus,
        locationConditionDraft: [],
        conditionalApprovals: [],
        uacApprovals: [],
        signedContracts: [],
        requestedButExcludedLocations: [],
        projectComponents: [{ _id: ID_A, name: 'Alpha', crossedOut: false }],
        ...answer,
      }
      proposalStore.setCurrentProposal.mockResolvedValue(proposalWithAnswer)
      const answerWrapper = mountComponent(false)
      proposalStore.currentProposal = proposalWithAnswer
      await flushPromises()
      return answerWrapper
    }

    // LOCATION CHECK shows the step in the open tasks, later statuses in the location section.
    const getConditionTodo = (todoWrapper: ReturnType<typeof mountComponent>): IProjectTodo =>
      [
        ...((todoWrapper.findComponent(ProjectTodos).props('projectTodos') as IProjectTodo[]) ?? []),
        ...((todoWrapper.findComponent(DIZDetailSection).props('projectTodos') as IProjectTodo[]) ?? []),
      ].find((todo) => todo.type === 'condition-check') as IProjectTodo

    const entries = [{ projectComponentId: ID_A, dataAmount: 5 }]
    const uacVote = (fields: Record<string, unknown> = {}) => ({
      location: 'UKL',
      dataAmount: 30,
      _id: 'uac-id',
      createdAt: new Date(),
      ...fields,
    })
    const acceptedCondition = (fields: Record<string, unknown> = {}) =>
      ({
        location: 'UKL',
        isAccepted: true,
        reviewedAt: '2026-12-01T10:00:00Z',
        dataAmount: 20,
        conditionReasoning: 'Condition',
        _id: 'conditional-id',
        createdAt: new Date(),
        ...fields,
      }) as IConditionalApproval
    const apiError = (status: number, code?: string) =>
      new AxiosError('Error', String(status), undefined, undefined, {
        status,
        data: { errors: code ? [{ code }] : [] },
      } as AxiosResponse)

    it('renders the project components area', () => {
      expect(wrapper.findComponent(ProjectComponents).exists()).toBe(true)
    })

    it('carries the stored ids of a conditional approval into the condition todo', async () => {
      const todoWrapper = await mountWithAnswer({
        conditionalApprovals: [
          {
            location: 'UKL',
            isAccepted: false,
            dataAmount: 20,
            conditionReasoning: 'Condition',
            projectComponentIds: [ID_A],
            _id: 'conditional-id',
            createdAt: new Date(),
          },
        ],
      })

      expect(getConditionTodo(todoWrapper).condition).toEqual(
        expect.objectContaining({ dataAmount: 20, conditionReasoning: 'Condition', projectComponentIds: [ID_A] }),
      )
    })

    it('carries the stored ids of a UAC approval into the condition todo', async () => {
      const todoWrapper = await mountWithAnswer({
        uacApprovals: [
          { location: 'UKL', dataAmount: 30, projectComponentIds: [ID_A], _id: 'uac-id', createdAt: new Date() },
        ],
      })

      expect(getConditionTodo(todoWrapper).condition).toEqual({
        conditionReasoning: '',
        dataAmount: 30,
        projectComponentIds: [ID_A],
        projectComponentDataAmounts: undefined,
      })
    })

    it('carries the stored numbers into the condition todo', async () => {
      const todoWrapper = await mountWithAnswer({
        uacApprovals: [uacVote({ projectComponentIds: [ID_A], projectComponentDataAmounts: entries })],
      })

      expect(getConditionTodo(todoWrapper).condition?.projectComponentDataAmounts).toEqual(entries)
    })

    it('sends the ticked components with their numbers with an approval and opens the dashboard', async () => {
      const todoWrapper = await mountWithAnswer({
        uacApprovals: [{ location: 'UKL', dataAmount: 30, _id: 'uac-id', createdAt: new Date() }],
      })

      await getConditionTodo(todoWrapper).action(true, 30, 'Condition', entries)
      await flushPromises()

      expect(proposalStore.setDizConditionApproval).toHaveBeenCalledWith('proposalId', {
        value: true,
        dataAmount: 30,
        conditionReasoning: 'Condition',
        projectComponentDataAmounts: entries,
      })
      expect(proposalStore.setLocationProjectComponents).not.toHaveBeenCalled()
      expect(showSuccessMessage).toHaveBeenCalledWith('general.submitted')
      expect(useRouter().push).toHaveBeenCalledWith({ name: RouteName.Dashboard })
    })

    it('sends an empty list when the todo passes none', async () => {
      const todoWrapper = await mountWithAnswer({
        uacApprovals: [{ location: 'UKL', dataAmount: 30, _id: 'uac-id', createdAt: new Date() }],
      })

      await getConditionTodo(todoWrapper).action(true, 30, '')
      await flushPromises()

      expect(proposalStore.setDizConditionApproval).toHaveBeenCalledWith('proposalId', {
        value: true,
        dataAmount: 30,
        conditionReasoning: '',
        projectComponentDataAmounts: [],
      })
    })

    it('sends no ids with a decline', async () => {
      const todoWrapper = await mountWithAnswer(
        { locationConditionDraft: [{ location: 'UKL', dataAmount: 30 } as IConditionalApproval] },
        LocationState.DizConditionCheck,
      )

      getConditionTodo(todoWrapper).action(false)
      todoWrapper.findAllComponents(DeclineDialog)[0].vm.$emit('confirm', 'No capacity')
      await flushPromises()

      expect(proposalStore.setDizConditionApproval).toHaveBeenCalledWith('proposalId', {
        value: false,
        declineReason: 'No capacity',
      })
    })

    it('reloads the proposal when the API reports that the list changed in the meantime', async () => {
      const todoWrapper = await mountWithAnswer({
        uacApprovals: [{ location: 'UKL', dataAmount: 30, _id: 'uac-id', createdAt: new Date() }],
      })
      proposalStore.setCurrentProposal.mockClear()
      proposalStore.setDizConditionApproval.mockRejectedValueOnce(
        apiError(400, BadRequestError.ProjectComponentSelectionInvalid),
      )

      await getConditionTodo(todoWrapper).action(true, 30, '', entries)
      await flushPromises()

      expect(showErrorMessage).toHaveBeenCalledWith('proposal.projectComponentsChangedMeanwhile')
      expect(proposalStore.setCurrentProposal).toHaveBeenCalledWith('proposalId')
    })

    it('shows the general error for any other failure', async () => {
      const todoWrapper = await mountWithAnswer({
        uacApprovals: [{ location: 'UKL', dataAmount: 30, _id: 'uac-id', createdAt: new Date() }],
      })
      proposalStore.setCurrentProposal.mockClear()
      proposalStore.setDizConditionApproval.mockRejectedValueOnce(new Error('network'))

      await getConditionTodo(todoWrapper).action(true, 30, '', entries)
      await flushPromises()

      expect(showErrorMessage).toHaveBeenCalledWith('general.failedSubmit')
      expect(proposalStore.setCurrentProposal).not.toHaveBeenCalled()
    })

    it('shows that the answer can no longer be changed when the full route answers 403, and reloads', async () => {
      const todoWrapper = await mountWithAnswer({ uacApprovals: [uacVote()] })
      proposalStore.setCurrentProposal.mockClear()
      proposalStore.setDizConditionApproval.mockRejectedValueOnce(apiError(403))

      await getConditionTodo(todoWrapper).action(true, 30, '', entries)
      await flushPromises()

      expect(showErrorMessage).toHaveBeenCalledWith('proposal.componentAnswerNotChangeable')
      expect(proposalStore.setCurrentProposal).toHaveBeenCalledWith('proposalId')
    })

    // Section 5.3 (D2, D3): FDPG's acceptance and the signature make the answer read-only, and the step says which.
    // Section 5.6 (D6): a positive answer saves its components on change.
    describe('mode of the step', () => {
      it.each([
        [
          'LOCATION CHECK, first answer (UAC draft only)',
          {
            status: ProposalStatus.LocationCheck,
            locationConditionDraft: [{ location: 'UKL', dataAmount: 30 } as IConditionalApproval],
          },
          LocationState.DizConditionCheck,
          'full',
          false,
          undefined,
        ],
        [
          'LOCATION CHECK, answer without condition',
          { status: ProposalStatus.LocationCheck, uacApprovals: [uacVote()] },
          LocationState.UacApproved,
          'full',
          true,
          undefined,
        ],
        [
          'LOCATION CHECK, condition pending at FDPG',
          {
            status: ProposalStatus.LocationCheck,
            conditionalApprovals: [acceptedCondition({ isAccepted: false, reviewedAt: undefined })],
          },
          LocationState.ConditionalApprovalPending,
          'full',
          true,
          undefined,
        ],
        [
          'LOCATION CHECK, condition declined by FDPG',
          {
            status: ProposalStatus.LocationCheck,
            conditionalApprovals: [acceptedCondition({ isAccepted: false })],
          },
          LocationState.ConditionalApprovalDeclined,
          'full',
          false,
          undefined,
        ],
        [
          'LOCATION CHECK, condition accepted by FDPG',
          { status: ProposalStatus.LocationCheck, conditionalApprovals: [acceptedCondition()] },
          LocationState.ConditionalApprovalAccepted,
          'readonly',
          false,
          'accepted',
        ],
        [
          'LOCATION CHECK, accepted condition of an excluded location',
          {
            status: ProposalStatus.LocationCheck,
            conditionalApprovals: [acceptedCondition()],
            requestedButExcludedLocations: ['UKL'],
          },
          LocationState.RequestedButExcluded,
          'readonly',
          false,
          undefined,
        ],
        [
          'CONTRACTING, not signed, no condition',
          { status: ProposalStatus.Contracting, uacApprovals: [uacVote()] },
          LocationState.UacApproved,
          'full',
          true,
          undefined,
        ],
        [
          'CONTRACTING, not signed, condition pending at FDPG',
          {
            status: ProposalStatus.Contracting,
            conditionalApprovals: [acceptedCondition({ isAccepted: false, reviewedAt: undefined })],
          },
          LocationState.ConditionalApprovalPending,
          'full',
          true,
          undefined,
        ],
        [
          'CONTRACTING, condition accepted by FDPG, not signed',
          { status: ProposalStatus.Contracting, conditionalApprovals: [acceptedCondition()] },
          LocationState.ResearcherAcceptedContract,
          'readonly',
          false,
          'accepted',
        ],
        [
          'CONTRACTING, signed (signedContracts), no condition',
          { status: ProposalStatus.Contracting, uacApprovals: [uacVote()], signedContracts: ['UKL'] },
          LocationState.SignedContract,
          'readonly',
          false,
          'signed',
        ],
        [
          'CONTRACTING, signed (isContractSigned), no condition',
          { status: ProposalStatus.Contracting, uacApprovals: [uacVote({ isContractSigned: true })] },
          LocationState.SignedContract,
          'readonly',
          false,
          'signed',
        ],
        [
          'CONTRACTING, condition accepted by FDPG, signed',
          {
            status: ProposalStatus.Contracting,
            conditionalApprovals: [acceptedCondition({ isContractSigned: true })],
            signedContracts: ['UKL'],
          },
          LocationState.SignedContract,
          'readonly',
          false,
          'signed',
        ],
        [
          'CONTRACTING, excluded location',
          {
            status: ProposalStatus.Contracting,
            uacApprovals: [uacVote()],
            requestedButExcludedLocations: ['UKL'],
          },
          LocationState.RequestedButExcluded,
          'readonly',
          false,
          undefined,
        ],
        [
          'EXPECT DATA DELIVERY, signed',
          { status: ProposalStatus.ExpectDataDelivery, uacApprovals: [uacVote()], signedContracts: ['UKL'] },
          LocationState.SignedContract,
          'readonly',
          false,
          undefined,
        ],
        [
          'FINISHED PROJECT, signed',
          { status: ProposalStatus.FinishedProject, conditionalApprovals: [acceptedCondition()] },
          LocationState.SignedContract,
          'readonly',
          false,
          undefined,
        ],
      ])('%s: %s', async (_label, answer, locationStatus, expectedMode, expectedAutoSave, expectedLockReason) => {
        const todoWrapper = await mountWithAnswer(answer as Partial<IProposal>, locationStatus)
        const todo = getConditionTodo(todoWrapper)

        expect(todo.conditionMode).toBe(expectedMode)
        expect(todo.readonly).toBe(expectedMode === 'readonly')
        expect(!!todo.autoSaveComponents).toBe(expectedAutoSave)
        // The step names FDPG's acceptance and the signature as the reason, and no other read-only state
        expect(todo.conditionLockReason).toBe(expectedLockReason)
      })

      it('the step action always takes the full route, also with auto-save', async () => {
        const todoWrapper = await mountWithAnswer(
          { status: ProposalStatus.Contracting, uacApprovals: [uacVote()] },
          LocationState.UacApproved,
        )

        await getConditionTodo(todoWrapper).action(true, 30, '', entries)
        await flushPromises()

        expect(proposalStore.setDizConditionApproval).toHaveBeenCalledTimes(1)
        expect(proposalStore.setLocationProjectComponents).not.toHaveBeenCalled()
      })
    })

    // Section 5.6: the step asks before the page is left with an unsent first answer, unless it was just sent.
    describe('answer sent', () => {
      const answerSent = (todoWrapper: ReturnType<typeof mountComponent>) =>
        (todoWrapper.vm.$ as unknown as { provides: Record<symbol, { value: boolean }> }).provides[
          CONDITION_ANSWER_SENT_KEY as symbol
        ]

      it('is false until the answer is sent, then true', async () => {
        const todoWrapper = await mountWithAnswer({ uacApprovals: [uacVote()] })
        expect(answerSent(todoWrapper).value).toBe(false)

        await getConditionTodo(todoWrapper).action(true, 30, '', entries)
        await flushPromises()

        expect(answerSent(todoWrapper).value).toBe(true)
      })

      it('becomes true with a decline', async () => {
        const todoWrapper = await mountWithAnswer(
          { locationConditionDraft: [{ location: 'UKL', dataAmount: 30 } as IConditionalApproval] },
          LocationState.DizConditionCheck,
        )

        getConditionTodo(todoWrapper).action(false)
        todoWrapper.findAllComponents(DeclineDialog)[0].vm.$emit('confirm', 'No capacity')
        await flushPromises()

        expect(answerSent(todoWrapper).value).toBe(true)
      })

      it('stays false when sending fails', async () => {
        const todoWrapper = await mountWithAnswer({ uacApprovals: [uacVote()] })
        proposalStore.setDizConditionApproval.mockRejectedValueOnce(new Error('network'))

        await getConditionTodo(todoWrapper).action(true, 30, '', entries)
        await flushPromises()

        expect(answerSent(todoWrapper).value).toBe(false)
      })
    })

    // Section 5.6: the step's component auto-save finishes before ✓ or ✗ sends the answer.
    describe('settling the auto-save before the answer', () => {
      const registerHooks = (todoWrapper: ReturnType<typeof mountComponent>, hooks?: ConditionAnswerHooks) =>
        (
          todoWrapper.vm.$ as unknown as {
            provides: Record<symbol, (hooks: ConditionAnswerHooks | undefined) => void>
          }
        ).provides[CONDITION_ANSWER_SETTLE_KEY as symbol](hooks)
      const stepHooks = (components?: typeof entries) => ({
        settleBeforeAnswer: vi.fn((_isAccept: boolean) => Promise.resolve(components)),
        answerFailed: vi.fn(),
      })

      it('waits for the step before ✓ sends the answer', async () => {
        const todoWrapper = await mountWithAnswer({ uacApprovals: [uacVote()] })
        let finishSettle: () => void = () => {}
        const hooks = stepHooks()
        hooks.settleBeforeAnswer.mockImplementationOnce(
          () => new Promise((resolve) => (finishSettle = () => resolve(undefined))),
        )
        registerHooks(todoWrapper, hooks)

        void getConditionTodo(todoWrapper).action(true, 30, '', entries)
        await flushPromises()
        expect(hooks.settleBeforeAnswer).toHaveBeenCalledWith(true)
        expect(proposalStore.setDizConditionApproval).not.toHaveBeenCalled()

        finishSettle()
        await flushPromises()
        expect(proposalStore.setDizConditionApproval).toHaveBeenCalledTimes(1)
        expect(hooks.answerFailed).not.toHaveBeenCalled()
      })

      it('sends the components the step returns after the settle, not those of the click', async () => {
        const todoWrapper = await mountWithAnswer({ uacApprovals: [uacVote()] })
        const afterSettle = [{ projectComponentId: ID_A, dataAmount: 7 }]
        registerHooks(todoWrapper, stepHooks(afterSettle))

        await getConditionTodo(todoWrapper).action(true, 30, 'Condition', entries)
        await flushPromises()

        expect(proposalStore.setDizConditionApproval).toHaveBeenCalledWith('proposalId', {
          value: true,
          dataAmount: 30,
          conditionReasoning: 'Condition',
          projectComponentDataAmounts: afterSettle,
        })
      })

      it.each([
        ['a network error', () => new Error('network'), false],
        ['a 403, after the reload', () => apiError(403), true],
        ['a 403 whose reload fails too', () => apiError(403), true],
      ])('tells the step when ✓ fails with %s', async (label, error, isReloaded) => {
        const todoWrapper = await mountWithAnswer({ uacApprovals: [uacVote()] })
        const hooks = stepHooks()
        registerHooks(todoWrapper, hooks)
        proposalStore.setCurrentProposal.mockClear()
        if (label.includes('reload fails')) {
          proposalStore.setCurrentProposal.mockRejectedValueOnce(new Error('network'))
        }
        proposalStore.setDizConditionApproval.mockRejectedValueOnce(error())

        await expect(getConditionTodo(todoWrapper).action(true, 30, '', entries)).resolves.toBeUndefined()
        await flushPromises()

        expect(proposalStore.setCurrentProposal).toHaveBeenCalledTimes(isReloaded ? 1 : 0)
        expect(hooks.answerFailed).toHaveBeenCalledTimes(1)
        expect(useRouter().push).not.toHaveBeenCalled()
      })

      it('tells the step when ✓ has no data amount to send', async () => {
        const todoWrapper = await mountWithAnswer({ uacApprovals: [uacVote()] })
        const hooks = stepHooks()
        registerHooks(todoWrapper, hooks)

        await getConditionTodo(todoWrapper).action(true, undefined, '', entries)

        expect(showErrorMessage).toHaveBeenCalledWith('general.failedSubmit')
        expect(proposalStore.setDizConditionApproval).not.toHaveBeenCalled()
        expect(hooks.answerFailed).toHaveBeenCalledTimes(1)
      })

      it('waits for the step before ✗ opens the decline dialog', async () => {
        const todoWrapper = await mountWithAnswer(
          { locationConditionDraft: [{ location: 'UKL', dataAmount: 30 } as IConditionalApproval] },
          LocationState.DizConditionCheck,
        )
        const hooks = stepHooks()
        registerHooks(todoWrapper, hooks)

        await getConditionTodo(todoWrapper).action(false)

        expect(hooks.settleBeforeAnswer).toHaveBeenCalledWith(false)
        expect(hooks.answerFailed).not.toHaveBeenCalled()
        expect(todoWrapper.findAllComponents(DeclineDialog)[0].props('modelValue')).toBe(true)
      })

      it('sends the answer without waiting once the step has removed itself', async () => {
        const todoWrapper = await mountWithAnswer({ uacApprovals: [uacVote()] })
        const hooks = stepHooks()
        registerHooks(todoWrapper, hooks)
        registerHooks(todoWrapper, undefined)

        await getConditionTodo(todoWrapper).action(true, 30, '', entries)
        await flushPromises()

        expect(hooks.settleBeforeAnswer).not.toHaveBeenCalled()
        expect(proposalStore.setDizConditionApproval).toHaveBeenCalledWith(
          'proposalId',
          expect.objectContaining({ projectComponentDataAmounts: entries }),
        )
      })
    })
  })

  describe('Data delivery section', () => {
    const mountWithStatus = (status: ProposalStatus) => {
      const proposalWithStatus: IProposal = { ...JSON.parse(JSON.stringify(mockProposal)), status }
      proposalStore.currentProposal = proposalWithStatus
      proposalStore.setCurrentProposal.mockResolvedValueOnce(proposalWithStatus)
      return mountComponent(false)
    }

    it.each([
      ProposalStatus.ExpectDataDelivery,
      ProposalStatus.DataResearch,
      ProposalStatus.DataCorrupt,
      ProposalStatus.FinishedProject,
      ProposalStatus.ReadyToArchive,
      ProposalStatus.Archived,
    ])('is shown in %s', (status) => {
      const statusWrapper = mountWithStatus(status)

      expect(statusWrapper.findComponent(ProjectDMSOverview).exists()).toBe(true)
    })

    it.each([ProposalStatus.LocationCheck, ProposalStatus.Contracting, ProposalStatus.Rejected])(
      'is not shown in %s',
      (status) => {
        const statusWrapper = mountWithStatus(status)

        expect(statusWrapper.findComponent(ProjectDMSOverview).exists()).toBe(false)
      },
    )
  })
})
