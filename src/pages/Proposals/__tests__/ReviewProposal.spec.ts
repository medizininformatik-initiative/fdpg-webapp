import { createTestingPinia } from '@pinia/testing'
import { flushPromises, shallowMount } from '@vue/test-utils'
import ReviewProposal from '../ReviewProposal.vue'
import { useProposalStore } from '@/stores/proposal/proposal.store'
import { useCommentStore } from '@/stores/comment/comment.store'
import type { MockedObject } from 'vitest'
import useNotifications from '@/composables/use-notifications'
import type { IProposal } from '@/types/proposal.types'
import { mockProposal } from '@/mocks/proposal.mock'
import { useRouter } from 'vue-router'
import { RouteName } from '@/types/route-name.enum'
import ConfiguredPartsTabbed from '@/components/configured-form/ConfiguredPartsTabbed.vue'
import ReviewLabel from '@/components/ReviewLabel.vue'
import { loadConfiguredSummaryParts } from '@/components/configured-form/configured-summary-parts'

vi.mock('vue-i18n', () => ({
  createI18n: vi.fn(),
  useI18n: vi.fn().mockImplementation(() => ({
    t: vi.fn().mockImplementation((key: string) => key),
  })),
}))

vi.mock('vue-router', () => {
  const pushMock = vi.fn()
  return {
    createRouter: vi.fn().mockImplementation(() => ({ beforeEach: vi.fn() })),
    createWebHistory: vi.fn(),
    useRoute: vi.fn().mockReturnValue({ query: { anchor: 'anchorId' }, params: { id: '630dd9e8c8a548d21ef4c356' } }),
    useRouter: vi.fn(() => ({
      push: pushMock,
    })),
  }
})

vi.mock('@/components/configured-form/configured-summary-parts', () => ({ loadConfiguredSummaryParts: vi.fn() }))

vi.mock('@/composables/use-notifications', () => ({
  default: vi.fn().mockReturnValue({
    showSuccessMessage: vi.fn(),
    showErrorMessage: vi.fn(),
  }),
}))

const mountComponent = (withPinia = true) => {
  const plugins: any[] = withPinia ? [createTestingPinia()] : []
  return shallowMount(ReviewProposal, {
    global: {
      plugins,
      stubs: {
        'el-container': false,
        'el-form': false,
        'el-row': false,
        'el-col': false,
        'el-button': false,
        LeadHeader: false,
      },
    },
    props: {},
  })
}

describe('ReviewProposal', () => {
  let wrapper: ReturnType<typeof mountComponent>
  let proposalStore: MockedObject<ReturnType<typeof useProposalStore>>
  let commentStore: MockedObject<ReturnType<typeof useCommentStore>>

  const { showErrorMessage } = useNotifications()

  const anchorMock = {
    scrollIntoView: vi.fn(),
  }

  const getButtonByText = (text: string) => {
    const buttons = wrapper.findAll('button')
    return buttons.filter((button) => button.text() === text)[0]
  }

  describe('In any case', () => {
    let proposal: IProposal

    it('renders', () => {
      expect(wrapper).toBeTruthy()
    })

    beforeEach(() => {
      vi.clearAllMocks()
      vi.spyOn(document, 'getElementById').mockReturnValue(anchorMock as any)

      createTestingPinia()
      proposal = JSON.parse(JSON.stringify(mockProposal))

      proposalStore = vi.mocked(useProposalStore())
      commentStore = vi.mocked(useCommentStore())
      proposalStore.currentProposal = proposal
      proposalStore.setCurrentProposal.mockResolvedValueOnce(proposal)

      wrapper = mountComponent(false) as any
    })

    it('sets the currentProposal', () => {
      expect(proposalStore.setCurrentProposal).toHaveBeenCalledWith(proposal._id)
    })

    it('fetches the comments', () => {
      expect(commentStore.fetchAll).toHaveBeenCalledWith({ proposalId: proposal._id })
    })

    it('scrolls to the anchor', async () => {
      await flushPromises()
      expect(anchorMock.scrollIntoView).toHaveBeenCalledWith({ block: 'start', behavior: 'smooth' })
    })

    it('navigates to the detail page on detail button press', async () => {
      const router = useRouter()
      const button = getButtonByText('proposal.projectDetails')
      await button.trigger('click')
      expect(router.push).toHaveBeenCalledWith({ name: RouteName.ProposalDetails, params: { id: proposal._id } })
    })
  })

  describe('Unhappy paths', () => {
    beforeEach(() => {
      vi.clearAllMocks()
    })
    describe('On mounted when the proposal fails to be set', () => {
      beforeEach(() => {
        createTestingPinia()
        proposalStore = vi.mocked(useProposalStore())
        proposalStore.setCurrentProposal.mockRejectedValueOnce(new Error('error'))
        wrapper = mountComponent(false) as any
      })

      it('shows an error message', async () => {
        expect(showErrorMessage).toHaveBeenCalledTimes(1)
      })

      it('routes back to the dashboard', async () => {
        const router = useRouter()
        expect(router.push).toHaveBeenCalledWith({ name: RouteName.Dashboard })
      })
    })

    describe('On mounted when the comments fail to be loaded', () => {
      beforeEach(() => {
        createTestingPinia()
        proposalStore = vi.mocked(useProposalStore())
        proposalStore.setCurrentProposal.mockResolvedValueOnce(mockProposal)
        commentStore = vi.mocked(useCommentStore())
        commentStore.fetchAll.mockRejectedValueOnce(new Error('error'))
        wrapper = mountComponent(false) as any
      })

      it('shows an error message', async () => {
        await flushPromises()
        expect(showErrorMessage).toHaveBeenCalledTimes(1)
      })
    })
  })

  describe("a configured data source's own part (review finding B4)", () => {
    const summaryPart = {
      key: 'GEMTEX',
      formVersion: 2,
      shortName: 'GeMTeX',
      form: {
        basicFields: [
          { key: 'projectResponsible', enabled: false, required: false },
          { key: 'projectDuration', enabled: false, required: false },
        ],
        elements: [],
        variables: {},
      },
      answers: { q1: 'Cohort A' },
    }

    const mountWith = async (proposal: IProposal) => {
      vi.clearAllMocks()
      createTestingPinia()
      proposalStore = vi.mocked(useProposalStore())
      proposalStore.currentProposal = proposal
      proposalStore.setCurrentProposal.mockResolvedValueOnce(proposal)
      const mounted = mountComponent(false) as any
      await flushPromises()
      return mounted
    }
    const visibleCount = (mounted: any) => mounted.vm.getVisibleSections(mounted.vm.sections).length
    const generalTermKeys = (mounted: any) =>
      mounted.vm.sections
        .find((section: any) => section.key === 'userProject')
        .mapping.find((card: any) => card.key === 'generalProjectInformation')
        .terms.map((term: any) => term.definitions[0][0].key)

    it("shows the parts in one tabbed section after today's sections and numbers the appendix after it", async () => {
      vi.mocked(loadConfiguredSummaryParts).mockResolvedValue([summaryPart] as any)
      const proposal = {
        ...JSON.parse(JSON.stringify(mockProposal)),
        selectedDataSources: [],
        configuredDataSources: [{ key: 'GEMTEX', formVersion: 2, answers: { q1: 'Cohort A' } }],
      }

      const mounted = await mountWith(proposal)

      expect(loadConfiguredSummaryParts).toHaveBeenCalledWith(proposal._id, proposal.configuredDataSources)
      const summary = mounted.findComponent(ConfiguredPartsTabbed)
      expect(summary.props('parts')).toEqual([summaryPart])
      expect(summary.props('number')).toBe(visibleCount(mounted) + 1)
      expect(mounted.findComponent(ReviewLabel).props('number')).toBe(`${visibleCount(mounted) + 2}`)
    })

    it('numbers the appendix after the one tabbed section, whatever the number of parts (decision 9)', async () => {
      vi.mocked(loadConfiguredSummaryParts).mockResolvedValue([summaryPart, { ...summaryPart, key: 'DIFE' }] as any)
      const mounted = await mountWith({
        ...JSON.parse(JSON.stringify(mockProposal)),
        selectedDataSources: [],
        configuredDataSources: [
          { key: 'GEMTEX', formVersion: 2 },
          { key: 'DIFE', formVersion: 1 },
        ],
      })

      expect(mounted.findComponent(ReviewLabel).props('number')).toBe(`${visibleCount(mounted) + 2}`)
    })

    it('leaves out the basic fields the data source switched off', async () => {
      vi.mocked(loadConfiguredSummaryParts).mockResolvedValue([summaryPart] as any)
      const mounted = await mountWith({
        ...JSON.parse(JSON.stringify(mockProposal)),
        selectedDataSources: [],
        configuredDataSources: [{ key: 'GEMTEX', formVersion: 2 }],
      })

      expect(mounted.vm.sections.find((section: any) => section.key === 'projectResponsible').shouldHide).toBe(true)
      expect(generalTermKeys(mounted)).not.toContain('projectDuration')
      expect(generalTermKeys(mounted)).toContain('keywords')
    })

    it('shows an MII application exactly as today', async () => {
      const mounted = await mountWith(JSON.parse(JSON.stringify(mockProposal)))

      expect(loadConfiguredSummaryParts).not.toHaveBeenCalled()
      expect(mounted.findComponent(ConfiguredPartsTabbed).exists()).toBe(false)
      expect(mounted.findComponent(ReviewLabel).props('number')).toBe(`${visibleCount(mounted) + 1}`)
      expect(mounted.vm.sections.find((section: any) => section.key === 'projectResponsible').shouldHide).toBeFalsy()
      expect(generalTermKeys(mounted)).toContain('projectDuration')
    })
  })
})
