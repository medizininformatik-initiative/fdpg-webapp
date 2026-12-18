import { createTestingPinia } from '@pinia/testing'
import ResearcherDetailsRegisteringForm from '../Proposals/Details/ResearcherDetailsRegisteringForm.vue'
import { flushPromises, shallowMount } from '@vue/test-utils'
import { useProposalStore } from '@/stores/proposal/proposal.store'
import type { MockedObject } from 'vitest'
import { mockProposal } from '@/mocks/proposal.mock'
import { ProposalStatus, type IProposal } from '@/types/proposal.types'
import type { IButtonConfig } from '@/types/button-config.interface'
import { PlatformIdentifier } from '@/types/platform-identifier.enum'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ProjectPublications from '@/components/ProjectPublications.vue'
import ProjectReports from '@/components/ProjectReports.vue'

vi.mock('vue-i18n', () => ({
  createI18n: vi.fn(),
  useI18n: vi.fn().mockImplementation(() => ({
    t: vi.fn().mockImplementation((key: string) => key),
  })),
}))

vi.mock('@/plugins/i18n', () => ({
  i18n: { global: { t: vi.fn().mockReturnValue('Test') } },
}))

vi.mock('vue-router', () => ({
  createRouter: vi.fn().mockImplementation(() => ({ beforeEach: vi.fn() })),
  createWebHistory: vi.fn(),
  useRoute: vi.fn().mockReturnValue({ query: {}, params: { id: 'proposalId' } }),
  useRouter: vi.fn(() => ({ push: vi.fn() })),
}))

vi.mock('@/composables/use-notifications', () => ({
  default: vi.fn().mockReturnValue({ showSuccessMessage: vi.fn(), showErrorMessage: vi.fn() }),
}))

describe('ResearcherDetailsRegisteringForm for an old DIfE registration (FDPG-26)', () => {
  let proposalStore: MockedObject<ReturnType<typeof useProposalStore>>

  beforeEach(() => {
    vi.clearAllMocks()
    createTestingPinia()
    proposalStore = vi.mocked(useProposalStore())
  })

  const mountWith = async (status: ProposalStatus, selectedDataSources: PlatformIdentifier[]) => {
    const loaded = { ...JSON.parse(JSON.stringify(mockProposal)), status, selectedDataSources } as IProposal
    proposalStore.setCurrentProposal.mockResolvedValue(loaded)
    proposalStore.currentProposal = loaded
    const mounted = shallowMount(ResearcherDetailsRegisteringForm, {
      global: { stubs: { 'el-container': false } },
    })
    await flushPromises()
    return mounted
  }
  const archiveButton = (mounted: Awaited<ReturnType<typeof mountWith>>) =>
    (mounted.findComponent({ name: 'DetailTopBar' }).props('buttons') as IButtonConfig[]).find(
      (button) => button.label === 'proposal.archiveProject',
    )

  it('hides the archive button from the applicant', async () => {
    expect(archiveButton(await mountWith(ProposalStatus.ReadyToArchive, [PlatformIdentifier.LegacyDife]))?.isHidden).toBe(
      true,
    )
    expect(archiveButton(await mountWith(ProposalStatus.ReadyToArchive, [PlatformIdentifier.Mii]))?.isHidden).toBe(
      false,
    )
  })

  it('disables publications and reports on an old DIfE registration only', async () => {
    const oldDife = await mountWith(ProposalStatus.Published, [PlatformIdentifier.LegacyDife])
    expect(oldDife.findComponent(ProjectPublications).props('isDisabled')).toBe(true)
    expect(oldDife.findComponent(ProjectReports).props('isDisabled')).toBe(true)

    const mii = await mountWith(ProposalStatus.Published, [PlatformIdentifier.Mii])
    expect(mii.findComponent(ProjectPublications).props('isDisabled')).toBeFalsy()
    expect(mii.findComponent(ProjectReports).props('isDisabled')).toBeFalsy()
  })
})
