import ConfiguredPartsDetails from '@/components/Proposals/Details/ConfiguredPartsDetails.vue'
import { loadConfiguredSummaryParts } from '@/components/configured-form/configured-summary-parts'
import { Role } from '@/types/oidc.types'
import type { IProposal } from '@/types/proposal.types'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'

vi.mock('@/components/configured-form/configured-summary-parts', () => ({ loadConfiguredSummaryParts: vi.fn() }))

const proposalStore = reactive<{ currentProposal?: Partial<IProposal> }>({})
const authStore = reactive<{ singleKnownRole?: Role; assignedDataSources: string[] }>({ assignedDataSources: [] })
vi.mock('@/stores/proposal/proposal.store', () => ({ useProposalStore: () => proposalStore }))
vi.mock('@/stores/auth/auth.store', () => ({ useAuthStore: () => authStore }))

const tabbedStub = {
  name: 'ConfiguredPartsTabbed',
  props: ['parts', 'idPrefix', 'titleClass'],
  template: '<div data-testid="tabbed"><slot name="extra" v-for="part in parts" :part="part" /></div>',
}
const waveStub = { props: ['dataSourceKey', 'selections'], template: '<p :data-testid="`waves-${dataSourceKey}`" />' }

const PARTS = [
  { key: 'GEMTEX', formVersion: 1, answers: {} },
  { key: 'RKI_PANEL', formVersion: 2, waveSelections: [{ fileId: 'f', wave: '2024', version: '1', variables: [] }] },
]

const mountDetails = async (role: Role, parts: unknown[] = PARTS, assigned: string[] = []) => {
  proposalStore.currentProposal = { _id: 'p1', configuredDataSources: parts } as Partial<IProposal>
  authStore.singleKnownRole = role
  authStore.assignedDataSources = assigned
  const wrapper = mount(ConfiguredPartsDetails, {
    global: { stubs: { ConfiguredPartsTabbed: tabbedStub, WaveSelectionSummary: waveStub } },
  })
  await flushPromises()
  return wrapper
}

describe('ConfiguredPartsDetails.vue (decision 9, TMF row T-16)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(loadConfiguredSummaryParts).mockImplementation(async (_id, parts = []) =>
      parts.map((part) => ({ key: part.key, formVersion: part.formVersion })),
    )
  })

  it.each([[Role.Researcher], [Role.FdpgMember]])('shows %s every configured part, in tabs', async (role) => {
    const wrapper = await mountDetails(role)

    expect(loadConfiguredSummaryParts).toHaveBeenCalledWith('p1', PARTS)
    expect(wrapper.findComponent(tabbedStub).props('parts').map((part: { key: string }) => part.key)).toEqual([
      'GEMTEX',
      'RKI_PANEL',
    ])
  })

  it('shows a DataSource Member only the parts of the data sources assigned to them', async () => {
    await mountDetails(Role.DataSourceMember, PARTS, ['RKI_PANEL'])

    expect(loadConfiguredSummaryParts).toHaveBeenCalledWith('p1', [PARTS[1]])
  })

  it("puts Method B's waves into the data source's tab", async () => {
    const wrapper = await mountDetails(Role.Researcher)

    expect(wrapper.find('[data-testid="waves-RKI_PANEL"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="waves-GEMTEX"]').exists()).toBe(false)
  })

  it('shows nothing for an MII or DIfE application, whose details page stays as today', async () => {
    const wrapper = await mountDetails(Role.Researcher, [])

    expect(loadConfiguredSummaryParts).not.toHaveBeenCalled()
    expect(wrapper.find('[data-testid="configured-parts-details"]').exists()).toBe(false)
  })
})
