import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { createTestingPinia } from '@pinia/testing'
import FdpgTable from '@/components/FdpgTable.vue'
import { CardType } from '@/types/component.types'
import { Role } from '@/types/oidc.types'
import { PanelQuery } from '@/types/sort-filter.types'

vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({ t: (key: string) => key })),
}))

vi.mock('vue-router', () => ({
  createRouter: vi.fn(() => ({ beforeEach: vi.fn() })),
  createWebHistory: vi.fn(),
  useRouter: vi.fn(() => ({ push: vi.fn() })),
  useRoute: vi.fn(() => ({ query: {}, params: {} })),
}))

const rows = [
  { _id: 'id-1', projectAbbreviation: 'ABC', projectTitle: 'Title one' },
  { _id: 'id-2', projectAbbreviation: undefined, projectTitle: 'Title two' },
  { _id: 'id-3', projectAbbreviation: '', projectTitle: '' },
]

const mountTable = () =>
  mount(FdpgTable, {
    props: {
      panel: { type: CardType.Pending, query: PanelQuery.ResearcherPending, header: 'header' },
      columns: [
        { prop: 'projectAbbreviation', header: 'abbreviation', type: 'tag' as never },
        { prop: 'projectTitle', header: 'title', type: 'tag' as never },
      ],
      userRole: Role.Researcher,
      tableHeader: 'header',
    },
    global: {
      plugins: [
        ElementPlus,
        createTestingPinia({
          createSpy: vi.fn,
          initialState: { Proposal: { proposals: { [PanelQuery.ResearcherPending]: rows } } },
        }),
      ],
    },
  })

describe('FdpgTable.vue, the project abbreviation column (FDPG-7)', () => {
  it('shows the abbreviation, else the title, else the id; other tag columns show their value', async () => {
    const wrapper = mountTable()
    await flushPromises()
    const tags = wrapper.findAll('.el-tag').map((tag) => tag.text())
    expect(tags).toEqual(['ABC', 'Title one', 'Title two', 'Title two', 'id-3', ''])
  })
})
