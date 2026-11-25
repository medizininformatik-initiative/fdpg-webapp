import { createTestingPinia } from '@pinia/testing'
import { shallowMount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import DmsMemberDetails from '../Proposals/Details/DmsMemberDetails.vue'
import ProjectComponents from '@/components/ProjectComponents.vue'
import AppendixInfo from '@/components/AppendixInfo.vue'
import { useProposalStore } from '@/stores/proposal/proposal.store'
import { mockProposal } from '@/mocks/proposal.mock'
import { ProposalStatus, type IProposal } from '@/types/proposal.types'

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

vi.mock('vue-router', () => ({
  createRouter: vi.fn().mockImplementation(() => ({ beforeEach: vi.fn() })),
  createWebHistory: vi.fn(),
  useRoute: vi.fn().mockReturnValue({ query: {}, params: { id: 'proposalId' } }),
  useRouter: vi.fn(() => ({ push: vi.fn() })),
}))

describe('DmsMemberDetails', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders the project components area above the appendix', () => {
    const pinia = createTestingPinia({ createSpy: vi.fn })
    const proposalStore = useProposalStore(pinia)
    const proposal: IProposal = {
      ...JSON.parse(JSON.stringify(mockProposal)),
      status: ProposalStatus.ExpectDataDelivery,
    }
    proposalStore.currentProposal = proposal
    vi.mocked(proposalStore.setCurrentProposal).mockResolvedValue(proposal)

    const wrapper = shallowMount(DmsMemberDetails, {
      global: { plugins: [pinia], stubs: { 'el-container': false } },
    })

    const projectComponents = wrapper.findComponent(ProjectComponents)
    expect(projectComponents.exists()).toBe(true)
    expect(
      projectComponents.element.compareDocumentPosition(wrapper.findComponent(AppendixInfo).element) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })
})
