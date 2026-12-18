import { useAuthStore } from '@/stores/auth/auth.store'
import AppendixInfo from '../AppendixInfo.vue'
import { createTestingPinia } from '@pinia/testing'
import { mount } from '@vue/test-utils'
import { render } from '@testing-library/vue'
import { Role } from '@/types/oidc.types'
import { ProposalStatus } from '@/types/proposal.types'
import { PlatformIdentifier } from '@/types/platform-identifier.enum'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('vue-i18n', () => ({
  useI18n: vi.fn().mockImplementation(() => ({
    t: vi.fn().mockReturnValue('Test'),
    locale: {
      value: 'de-DE',
    },
  })),
}))

vi.mock('vue-router', () => ({
  createRouter: vi.fn().mockImplementation(() => ({ beforeEach: vi.fn() })),
  createWebHistory: vi.fn(),
  useRoute: vi.fn().mockReturnValue({ params: { id: 'proposalId' } }),
  useRouter: vi.fn(() => ({
    push: vi.fn(),
  })),
}))

let authStore: ReturnType<typeof useAuthStore>

describe('AppendixInfo.vue', () => {
  let wrapper: any
  beforeEach(() => {
    wrapper = mount(AppendixInfo, {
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
})

describe('AppendixInfo.vue for an old DIfE application (FDPG-26)', () => {
  const addDocuments = (container: Element) =>
    [...container.querySelectorAll('button')].filter((button) => button.textContent?.includes('Test'))

  const renderFor = (role: Role, selectedDataSources: string[]) => {
    const pinia = createTestingPinia({
      createSpy: vi.fn,
      initialState: {
        auth: { singleKnownRole: role },
        Proposal: { currentProposal: { _id: 'proposalId', status: ProposalStatus.Draft, selectedDataSources } },
      },
    })
    vi.mocked(useAuthStore(pinia).hasFdpgLevelPermissions).mockReturnValue(role === Role.FdpgMember)
    return render(AppendixInfo, {
      global: { plugins: [pinia], stubs: ['el-col', 'el-row', 'el-progress', 'DocumentList', 'ContractAppendixList'] },
    })
  }

  it('offers the researcher no upload on an old DIfE draft', () => {
    const { container } = renderFor(Role.Researcher, [PlatformIdentifier.LegacyDife])
    expect(addDocuments(container)).toHaveLength(0)
  })

  it('offers the researcher the upload on an MII draft, as today', () => {
    const { container } = renderFor(Role.Researcher, [PlatformIdentifier.Mii])
    expect(addDocuments(container)).toHaveLength(1)
  })

  it('keeps the upload for the FDPG office', () => {
    const { container } = renderFor(Role.FdpgMember, [PlatformIdentifier.LegacyDife])
    expect(addDocuments(container)).toHaveLength(1)
  })
})
