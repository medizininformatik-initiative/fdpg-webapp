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
import type { IProjectTodo } from '@/types/project-todo.interface'
import { BadRequestError } from '@/types/bad-request-error.enum'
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
        projectComponents: [{ _id: ID_A, name: 'Alpha', crossedOut: false }],
        ...answer,
      }
      proposalStore.setCurrentProposal.mockResolvedValue(proposalWithAnswer)
      const answerWrapper = mountComponent(false)
      proposalStore.currentProposal = proposalWithAnswer
      await flushPromises()
      return answerWrapper
    }

    const getConditionTodo = (todoWrapper: ReturnType<typeof mountComponent>): IProjectTodo =>
      (todoWrapper.findComponent(ProjectTodos).props('projectTodos') as IProjectTodo[]).find(
        (todo) => todo.type === 'condition-check',
      ) as IProjectTodo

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
      })
    })

    it('sends the ticked ids with an approval', async () => {
      const todoWrapper = await mountWithAnswer({
        uacApprovals: [{ location: 'UKL', dataAmount: 30, _id: 'uac-id', createdAt: new Date() }],
      })

      await getConditionTodo(todoWrapper).action(true, 30, 'Condition', [ID_A])
      await flushPromises()

      expect(proposalStore.setDizConditionApproval).toHaveBeenCalledWith('proposalId', {
        value: true,
        dataAmount: 30,
        conditionReasoning: 'Condition',
        projectComponentIds: [ID_A],
      })
      expect(showSuccessMessage).toHaveBeenCalledWith('general.submitted')
    })

    it('sends an empty id list when the todo passes none', async () => {
      const todoWrapper = await mountWithAnswer({
        uacApprovals: [{ location: 'UKL', dataAmount: 30, _id: 'uac-id', createdAt: new Date() }],
      })

      await getConditionTodo(todoWrapper).action(true, 30, '')
      await flushPromises()

      expect(proposalStore.setDizConditionApproval).toHaveBeenCalledWith('proposalId', {
        value: true,
        dataAmount: 30,
        conditionReasoning: '',
        projectComponentIds: [],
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
        new AxiosError('Bad Request', '400', undefined, undefined, {
          status: 400,
          data: { errors: [{ code: BadRequestError.ProjectComponentSelectionInvalid }] },
        } as AxiosResponse),
      )

      await getConditionTodo(todoWrapper).action(true, 30, '', [ID_A])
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

      await getConditionTodo(todoWrapper).action(true, 30, '', [ID_A])
      await flushPromises()

      expect(showErrorMessage).toHaveBeenCalledWith('general.failedSubmit')
      expect(proposalStore.setCurrentProposal).not.toHaveBeenCalled()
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
