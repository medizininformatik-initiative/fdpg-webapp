import { fireEvent, render, screen } from '@testing-library/vue'
import { flushPromises } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import GuidePage from '../GuidePage.vue'
import { GuideBlockType, GuideState, type IDataSourceGuideTexts, type IGuideVersion } from '@/types/guide.types'

vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({
    t: (key: string, values?: Record<string, unknown>) => key + (values ? JSON.stringify(values) : ''),
    locale: ref('en'),
  })),
}))
const getReleasedNotesImage = vi.fn()
vi.mock('@/services/form-definition/form-definition.service', () => ({
  FormDefinitionService: vi.fn().mockImplementation(() => ({ getReleasedNotesImage })),
}))
vi.mock('@/services/guide/guide.service', () => ({ GuideService: vi.fn() }))

const guide: IGuideVersion = {
  state: GuideState.Released,
  version: 3,
  blocks: [{ type: GuideBlockType.Heading, text: { en: 'Before you start' } }],
  statements: [],
}
const dataSources: IDataSourceGuideTexts[] = [
  {
    key: 'GEMTEX',
    label: 'GeMTeX',
    formVersion: 2,
    notes: [{ type: GuideBlockType.Text, text: { en: '<p>GeMTeX notes.</p>' } }],
    statements: [],
  },
  { key: 'OTHER', label: 'Other source', formVersion: 1, notes: [], statements: [] },
]

const renderPage = (props: Record<string, unknown> = {}) =>
  render(GuidePage, { props: { guide, dataSources, ...props }, global: { plugins: [ElementPlus] } })

describe('GuidePage.vue (FDPG-6)', () => {
  it('shows the shared guide, then one tab per chosen data source with its notes and form version', () => {
    renderPage()

    expect(screen.getByTestId('guide-shared')).toHaveTextContent('Before you start')
    expect(screen.getByTestId('guide-notes-tab-GEMTEX')).toHaveTextContent('GeMTeX')
    expect(screen.getByTestId('guide-notes-tab-OTHER')).toHaveTextContent('Other source')
    expect(screen.getByTestId('guide-notes-GEMTEX')).toHaveTextContent('GeMTeX notes.')
    expect(screen.getByTestId('guide-notes-GEMTEX')).toHaveTextContent('proposal.guide_formVersion{"version":2}')
  })

  it('says so when a data source has no notes, and hides the shared card without a guide', () => {
    renderPage({ guide: undefined })

    expect(screen.queryByTestId('guide-shared')).not.toBeInTheDocument()
    expect(screen.getByTestId('guide-notes-OTHER')).toHaveTextContent('proposal.guide_noNotes{"name":"Other source"}')
  })

  it('marks each tab as opened or not opened from the stored keys', () => {
    renderPage({ openedKeys: ['GEMTEX'] })

    expect(screen.getByTestId('guide-notes-state-GEMTEX')).toHaveTextContent('proposal.guide_notesOpened')
    expect(screen.getByTestId('guide-notes-state-OTHER')).toHaveTextContent('proposal.guide_notesNotOpened')
  })

  it('reports a tab as opened only while the page is shown, and once per tab', async () => {
    const { emitted, rerender } = renderPage({ active: false })
    expect(emitted().opened).toBeUndefined()

    await rerender({ guide, dataSources, active: true })
    expect(emitted().opened).toEqual([['GEMTEX']])

    await fireEvent.click(screen.getByTestId('guide-notes-tab-OTHER'))
    await flushPromises()
    expect(emitted().opened).toEqual([['GEMTEX'], ['OTHER']])
  })

  it('does not report a tab the researcher opened before', () => {
    const { emitted } = renderPage({ active: true, openedKeys: ['GEMTEX'] })

    expect(emitted().opened).toBeUndefined()
  })
})
