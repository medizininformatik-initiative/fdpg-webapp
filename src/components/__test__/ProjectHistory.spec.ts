import ProjectHistory from '../Proposals/Details/ProjectHistory.vue'
import { createTestingPinia } from '@pinia/testing'
import { flushPromises, mount } from '@vue/test-utils'
import { useProposalStore } from '@/stores/proposal/proposal.store'
import { useLocationStore } from '@/stores/locations/location.store'
import { ProjectHistoryType, type IProposal, type IProposalHistory } from '@/types/proposal.types'
import type { ILocation } from '@/types/location.types'
import { describe, expect, it, vi } from 'vitest'

vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({
    t: (key: string, params?: Record<string, string>) =>
      params && Object.keys(params).length > 0 ? `${key} ${JSON.stringify(params)}` : key,
  })),
}))

const historyItem = (type: ProjectHistoryType, location?: string): IProposalHistory => ({
  createdAt: '2026-12-11T09:00:00.000Z',
  type,
  proposalVersion: { major: 1, minor: 0 },
  location,
})

const mountWithHistory = async (history: IProposalHistory[]) => {
  const pinia = createTestingPinia()
  vi.mocked(useLocationStore().getLocationLookupMap).mockResolvedValue({
    UKT: { _id: 'UKT', display: 'Universitätsklinikum Tübingen' } as ILocation,
  })
  useProposalStore().currentProposal = { history } as IProposal
  const wrapper = mount(ProjectHistory, { global: { plugins: [pinia] } })
  await flushPromises()
  return wrapper
}

describe('ProjectHistory.vue', () => {
  it.each([
    ['a reverted vote', ProjectHistoryType.FdpgLocationVoteReverted],
    ['a site that changed its project components', ProjectHistoryType.LocationProjectComponentsChange],
  ])('names the site for %s', async (_case, type) => {
    const wrapper = await mountWithHistory([historyItem(type, 'UKT')])

    const items = wrapper.findAll('.project-history__item')
    expect(items).toHaveLength(1)
    expect(items[0].text()).toContain(`history.${type}`)
    expect(items[0].text()).toContain('"location":"Universitätsklinikum Tübingen"')
  })

  it('shows the entry without a site when the event carries none', async () => {
    const wrapper = await mountWithHistory([historyItem(ProjectHistoryType.LocationProjectComponentsChange)])

    const item = wrapper.find('.project-history__item')
    expect(item.text()).toContain(`history.${ProjectHistoryType.LocationProjectComponentsChange}`)
    expect(item.text()).not.toContain('location')
  })
})
