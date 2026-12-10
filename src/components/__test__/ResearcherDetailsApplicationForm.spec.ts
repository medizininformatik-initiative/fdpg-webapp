import { createTestingPinia } from '@pinia/testing'
import ResearcherDetailsApplicationForm from '../Proposals/Details/ResearcherDetailsApplicationForm.vue'
import { flushPromises, shallowMount } from '@vue/test-utils'
import { useProposalStore } from '@/stores/proposal/proposal.store'
import { useCommentStore } from '@/stores/comment/comment.store'
import type { MockedObject } from 'vitest'
import useNotifications from '@/composables/use-notifications'
import { mockProposal } from '@/mocks/proposal.mock'
import { ProposalStatus, type IProposal } from '@/types/proposal.types'
import { useRouter } from 'vue-router'
import type { IButtonConfig } from '@/types/button-config.interface'
import { RouteName } from '@/types/route-name.enum'
import { useMessageBoxStore, type IMessageBox } from '@/stores/messageBox.store'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import ProjectDMSOverview from '@/components/DataDelivery/ProjectDMSOverview.vue'
import ProjectPublications from '@/components/ProjectPublications.vue'
import ProjectReports from '@/components/ProjectReports.vue'
import { PlatformIdentifier } from '@/types/platform-identifier.enum'
import type { IProjectTodo } from '@/types/project-todo.interface'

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

vi.mock('@/composables/use-notifications', () => {
  const showSuccessMessage = vi.fn()
  const showErrorMessage = vi.fn()

  return {
    default: vi.fn().mockReturnValue({
      showSuccessMessage,
      showErrorMessage,
    }),
  }
})

const mountComponent = (withPinia = true) => {
  const plugins: any[] = withPinia ? [createTestingPinia()] : []
  return shallowMount(ResearcherDetailsApplicationForm, {
    global: {
      plugins,
      stubs: {
        'el-container': false,
      },
    },
    props: {},
  })
}

describe('ResearcherDetailsApplicationForm', () => {
  let wrapper: ReturnType<typeof mountComponent>
  let proposalStore: MockedObject<ReturnType<typeof useProposalStore>>
  let commentStore: MockedObject<ReturnType<typeof useCommentStore>>
  let messageBoxStore: MockedObject<ReturnType<typeof useMessageBoxStore>>

  let proposal: IProposal

  beforeEach(() => {
    vi.clearAllMocks()

    createTestingPinia()
    proposal = JSON.parse(JSON.stringify(mockProposal))
    proposalStore = vi.mocked(useProposalStore())
    commentStore = vi.mocked(useCommentStore())
    messageBoxStore = vi.mocked(useMessageBoxStore())
    proposalStore.setCurrentProposal.mockResolvedValueOnce(proposal)
    proposalStore.currentProposal = proposal

    wrapper = mountComponent(false) as any
  })

  describe('In any case', () => {
    let proposal: IProposal

    it('renders', () => {
      expect(wrapper).toBeTruthy()
    })

    it('renders the project components area', () => {
      expect(wrapper.findComponent({ name: 'ProjectComponents' }).exists()).toBe(true)
    })

    beforeEach(() => {
      proposal = JSON.parse(JSON.stringify(mockProposal))

      proposalStore = vi.mocked(useProposalStore())
      commentStore = vi.mocked(useCommentStore())
      messageBoxStore = vi.mocked(useMessageBoxStore())
      proposalStore.currentProposal = proposal
      proposalStore.setCurrentProposal.mockResolvedValueOnce(proposal)

      wrapper = mountComponent(false) as any
    })

    it('sets the currentProposal', () => {
      expect(proposalStore.setCurrentProposal).toHaveBeenCalledWith('proposalId')
    })

    it('fetches the comments', () => {
      expect(commentStore.fetchAll).toHaveBeenCalledWith({ proposalId: 'proposalId' })
    })

    describe('Handling of top bar buttons', () => {
      it('opens the proposal', () => {
        const router = useRouter()
        const detailTopBar = wrapper.findComponent({ name: 'DetailTopBar' })
        const buttonProps = detailTopBar.props('buttons') as IButtonConfig[]
        const openButton = buttonProps.find((button) => button.label === 'proposal.toTheRequest')
        openButton?.action()

        expect(router.push).toHaveBeenCalledWith({ name: RouteName.EditProposal, params: { id: 'proposalId' } })
      })

      it('archives the proposal', async () => {
        const router = useRouter()
        const { showSuccessMessage, showErrorMessage } = useNotifications()

        proposalStore.currentProposal!.status = ProposalStatus.ReadyToArchive

        messageBoxStore.setMessageBoxInfo.mockImplementationOnce(async (config: IMessageBox) => {
          config.callback('confirm')
        })

        const detailTopBar = wrapper.findComponent({ name: 'DetailTopBar' })
        const buttonProps = detailTopBar.props('buttons') as IButtonConfig[]
        const openButton = buttonProps.find((button) => button.label === 'proposal.archiveProject')
        await openButton?.action()

        expect(showSuccessMessage).toHaveBeenCalledWith('general.submitted')
        expect(router.push).toHaveBeenCalledWith({ name: RouteName.Dashboard })
      })

      it('exports the proposal', async () => {
        proposalStore.currentProposal!.status = ProposalStatus.Draft
        const detailTopBar = wrapper.findComponent({ name: 'DetailTopBar' })
        const buttonProps = detailTopBar.props('buttons') as IButtonConfig[]
        const openButton = buttonProps.find((button) => button.label === 'proposal.exportPdfProposal')
        await openButton?.action()

        expect(proposalStore.getProposalPdfFile).toHaveBeenCalledWith('proposalId')
      })
    })
  })

  describe('Data delivery section', () => {
    it.each([
      ProposalStatus.ExpectDataDelivery,
      ProposalStatus.DataResearch,
      ProposalStatus.DataCorrupt,
      ProposalStatus.FinishedProject,
      ProposalStatus.ReadyToArchive,
      ProposalStatus.Archived,
    ])('renders the data delivery section in %s', async (status) => {
      proposalStore.currentProposal!.status = status
      await nextTick()

      expect(wrapper.findComponent(ProjectDMSOverview).exists()).toBe(true)
    })

    it('does not render the data delivery section in CONTRACTING', async () => {
      proposalStore.currentProposal!.status = ProposalStatus.Contracting
      await nextTick()

      expect(wrapper.findComponent(ProjectDMSOverview).exists()).toBe(false)
    })
  })

  describe('Publications and reports', () => {
    const mountWith = async (status: ProposalStatus, publications: IProposal['publications']) => {
      const loaded = { ...proposal, status, publications }
      proposalStore.setCurrentProposal.mockReset()
      proposalStore.setCurrentProposal.mockResolvedValueOnce(loaded)
      proposalStore.currentProposal = loaded
      const mounted = mountComponent(false)
      await flushPromises()
      return mounted
    }

    it.each([
      ProposalStatus.ExpectDataDelivery,
      ProposalStatus.DataResearch,
      ProposalStatus.DataCorrupt,
      ProposalStatus.FinishedProject,
      ProposalStatus.ReadyToArchive,
    ])('renders publications and reports in %s', async (status) => {
      const mounted = await mountWith(status, [])

      expect(mounted.findComponent(ProjectPublications).exists()).toBe(true)
      expect(mounted.findComponent(ProjectReports).exists()).toBe(true)
    })

    it('does not render publications and reports in ARCHIVED without a publication', async () => {
      const mounted = await mountWith(ProposalStatus.Archived, [])

      expect(mounted.findComponent(ProjectPublications).exists()).toBe(false)
      expect(mounted.findComponent(ProjectReports).exists()).toBe(false)
      expect(mounted.findComponent(ProjectDMSOverview).exists()).toBe(true)
    })

    it('renders publications and reports in ARCHIVED with a publication', async () => {
      const mounted = await mountWith(ProposalStatus.Archived, [
        { _id: 'publication-1', title: 'Paper', doi: '10.1000/x', link: '' },
      ] as unknown as IProposal['publications'])

      expect(mounted.findComponent(ProjectPublications).exists()).toBe(true)
      expect(mounted.findComponent(ProjectReports).exists()).toBe(true)
      expect(mounted.findComponent(ProjectDMSOverview).exists()).toBe(true)
    })

    it('does not render publications and reports in CONTRACTING', async () => {
      const mounted = await mountWith(ProposalStatus.Contracting, [])

      expect(mounted.findComponent(ProjectPublications).exists()).toBe(false)
      expect(mounted.findComponent(ProjectReports).exists()).toBe(false)
    })
  })

  describe('an old DIfE application (FDPG-26)', () => {
    const mountWith = async (status: ProposalStatus, selectedDataSources: PlatformIdentifier[]) => {
      const loaded = { ...proposal, status, selectedDataSources, contractAcceptedByResearcher: false }
      proposalStore.setCurrentProposal.mockReset()
      proposalStore.setCurrentProposal.mockResolvedValueOnce(loaded)
      proposalStore.currentProposal = loaded
      const mounted = mountComponent(false)
      await flushPromises()
      return mounted
    }
    const archiveButton = (mounted: ReturnType<typeof mountComponent>) =>
      (mounted.findComponent({ name: 'DetailTopBar' }).props('buttons') as IButtonConfig[]).find(
        (button) => button.label === 'proposal.archiveProject',
      )
    const signContractTodo = (mounted: ReturnType<typeof mountComponent>) =>
      (mounted.findComponent({ name: 'ProjectTodos' }).props('projectTodos') as IProjectTodo[]).find(
        (todo) => todo.testId === 'todo__button__signContract',
      )

    it('hides the archive button from the researcher', async () => {
      expect(archiveButton(await mountWith(ProposalStatus.Rejected, [PlatformIdentifier.LegacyDife]))?.isHidden).toBe(
        true,
      )
      expect(archiveButton(await mountWith(ProposalStatus.Rejected, [PlatformIdentifier.Mii]))?.isHidden).toBe(false)
    })

    it('disables publications and reports', async () => {
      const mounted = await mountWith(ProposalStatus.DataResearch, [PlatformIdentifier.Mii, PlatformIdentifier.LegacyDife])

      expect(mounted.findComponent(ProjectPublications).props('isDisabled')).toBe(true)
      expect(mounted.findComponent(ProjectReports).props('isDisabled')).toBe(true)
    })

    it('keeps publications and reports open on an MII application', async () => {
      const mounted = await mountWith(ProposalStatus.DataResearch, [PlatformIdentifier.Mii])

      expect(mounted.findComponent(ProjectPublications).props('isDisabled')).toBeFalsy()
      expect(mounted.findComponent(ProjectReports).props('isDisabled')).toBeFalsy()
    })

    it('shows the contract decision read-only', async () => {
      expect(signContractTodo(await mountWith(ProposalStatus.Contracting, [PlatformIdentifier.LegacyDife]))?.readonly).toBe(
        true,
      )
      expect(signContractTodo(await mountWith(ProposalStatus.Contracting, [PlatformIdentifier.Mii]))?.readonly).toBe(
        false,
      )
    })
  })
})
