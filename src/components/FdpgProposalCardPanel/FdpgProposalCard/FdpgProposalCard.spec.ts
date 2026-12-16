import { useAuthStore } from '@/stores/auth/auth.store'
import { CardType } from '@/types/component.types'
import { LocationState, ProposalStatus } from '@/types/proposal.types'
import type { VueWrapper } from '@vue/test-utils'
import { shallowMount } from '@vue/test-utils'
import FdpgProposalCard from './FdpgProposalCard.vue'
import { createTestingPinia } from '@pinia/testing'
import { mockProposalDetail } from '@/mocks/proposal.mock'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('vue-i18n', () => ({
  useI18n: vi.fn().mockImplementation(() => ({
    t: vi.fn().mockReturnValue('Test'),
    locale: {
      value: 'de-DE',
    },
  })),
}))

vi.mock('vue-router', () => {
  const mockRoute = { query: {}, params: {}, name: 'Dashboard' }
  return {
    createRouter: vi.fn().mockImplementation(() => ({ beforeEach: vi.fn() })),
    createWebHistory: vi.fn(),
    useRoute: vi.fn().mockReturnValue(mockRoute),
    useRouter: vi.fn(() => ({
      push: vi.fn(),
      currentRoute: { value: mockRoute },
    })),
  }
})

let authStore: ReturnType<typeof useAuthStore>

describe('FdpgProposalCard.vue', () => {
  let wrapper: VueWrapper<any>

  beforeEach(() => {
    wrapper = shallowMount(FdpgProposalCard, {
      props: {
        proposal: mockProposalDetail,
        type: CardType.Pending,
      },
      global: {
        plugins: [createTestingPinia()],
        stubs: ['el-col', 'el-row', 'el-progress'],
      },
    })
  })

  beforeEach(() => {
    authStore = vi.mocked(useAuthStore())
  })

  it('renders', () => {
    expect(wrapper).toBeTruthy()
  })

  describe('days left', () => {
    const mountWith = (status: ProposalStatus, locationState: LocationState, computedDueDate: number) =>
      shallowMount(FdpgProposalCard, {
        props: {
          proposal: { ...mockProposalDetail, status, locationState, computedDueDate },
          type: CardType.Pending,
        },
        global: {
          plugins: [createTestingPinia()],
          stubs: ['el-col', 'el-row', 'el-progress'],
        },
      })

    it('shows the days left of an open project', () => {
      const card = mountWith(ProposalStatus.Contracting, LocationState.ResearcherAcceptedContract, 5)

      expect(card.find('.due-date').text()).toBe('dashboard.xDaysLeft{"x":5}')
    })

    it('shows the days left of a finished project to a site that signed', () => {
      const card = mountWith(ProposalStatus.FinishedProject, LocationState.SignedContractAndContractingDone, 5)

      expect(card.find('.due-date').text()).toBe('dashboard.xDaysLeft{"x":5}')
    })

    it('hides the days of a finished project from a site that had not signed', () => {
      const card = mountWith(ProposalStatus.FinishedProject, LocationState.ResearcherAcceptedContract, -3)

      expect(card.find('.due-date').text()).toBe('')
      expect(card.find('.header').classes()).not.toContain('warn')
    })
  })

  describe('an old DIfE draft (FDPG-26)', () => {
    const mountDraft = (selectedDataSources: string[]) =>
      shallowMount(FdpgProposalCard, {
        props: {
          proposal: { ...mockProposalDetail, status: ProposalStatus.Draft, selectedDataSources },
          type: CardType.Draft,
        },
        global: {
          plugins: [createTestingPinia()],
          stubs: ['el-col', 'el-row', 'el-progress'],
        },
      })

    it('hides the duplicate icon and keeps the delete icon', () => {
      const card = mountDraft(['DIFE'])

      expect(card.find('[data-testid="card__duplicate"]').exists()).toBe(false)
      expect(card.find('[data-testid="card__delete"]').exists()).toBe(true)
    })

    it('hides the duplicate icon on a mixed MII and DIfE draft', () => {
      expect(mountDraft(['MII', 'DIFE']).find('[data-testid="card__duplicate"]').exists()).toBe(false)
    })

    it('keeps the duplicate icon on an MII draft', () => {
      const card = mountDraft(['MII'])

      expect(card.find('[data-testid="card__duplicate"]').exists()).toBe(true)
      expect(card.find('[data-testid="card__delete"]').exists()).toBe(true)
    })
  })

  describe('the project name (FDPG-7)', () => {
    const mountCard = (proposal: Record<string, unknown>) =>
      shallowMount(FdpgProposalCard, {
        props: { proposal: { ...mockProposalDetail, status: ProposalStatus.Draft, ...proposal } as any, type: CardType.Pending },
        global: { plugins: [createTestingPinia()], stubs: ['el-col', 'el-row', 'el-progress'] },
      })

    it('heads the card with the abbreviation and shows the title below it', () => {
      const card = mountCard({ projectAbbreviation: 'ShortCut', projectTitle: 'A long title' })
      expect(card.find('.title').text()).toBe('ShortCut')
      expect(card.find('.description').text()).toBe('A long title')
    })

    it('heads the card with the title once, when a configured application has no abbreviation', () => {
      const card = mountCard({ projectAbbreviation: undefined, projectTitle: 'A long title' })
      expect(card.find('.title').text()).toBe('A long title')
      expect(card.find('.description').exists()).toBe(false)
    })

    it('heads the card with the id before the title is typed in', () => {
      const card = mountCard({ projectAbbreviation: '', projectTitle: '' })
      expect(card.find('.title').text()).toBe('proposalId')
    })
  })
})
