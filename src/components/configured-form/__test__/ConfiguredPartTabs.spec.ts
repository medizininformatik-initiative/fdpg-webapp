import ConfiguredPartTabs from '@/components/configured-form/ConfiguredPartTabs.vue'
import { fireEvent, render, screen } from '@testing-library/vue'
import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'

vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({
    t: (key: string, params?: Record<string, unknown>) => (params ? `${key} ${Object.values(params).join(' ')}` : key),
    locale: ref('en'),
  })),
}))

const TABS = [
  { key: 'GEMTEX', name: 'GeMTeX', missing: 0, complete: true },
  { key: 'DIFE', name: 'DIfE', missing: 2 },
  { key: 'RKI', name: 'RKI Panel' },
]

const renderTabs = (tabs = TABS) =>
  render(ConfiguredPartTabs, {
    props: { tabs, idPrefix: 'test', label: 'Data sources' },
    slots: { default: '<template #default="{ tab }"><p>Part of {{ tab.key }}</p></template>' },
  })

describe('ConfiguredPartTabs.vue (PHASE1-RULES decision 9)', () => {
  it('gives each data source a tab with its name and its status', () => {
    renderTabs()

    expect(screen.getByRole('tablist', { name: 'Data sources' })).toBeInTheDocument()
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'GeMTeXproposal.configuredForm_complete',
      'DIfEproposal.configuredForm_fieldsMissing 2',
      'RKI Panel',
    ])
  })

  it('opens the first tab with missing answers, and shows only its panel', () => {
    renderTabs()

    expect(screen.getByRole('tab', { selected: true })).toHaveTextContent('DIfE')
    expect(screen.getByText('Part of DIFE')).toBeVisible()
    expect(screen.getByText('Part of GEMTEX')).not.toBeVisible()
  })

  it('opens the first tab when nothing is missing', () => {
    renderTabs([TABS[0], TABS[2]])

    expect(screen.getByRole('tab', { selected: true })).toHaveTextContent('GeMTeX')
  })

  it('switches on a click and tells which part came into view', async () => {
    const { emitted } = renderTabs()

    await fireEvent.click(screen.getByRole('tab', { name: 'RKI Panel' }))

    expect(screen.getByText('Part of RKI')).toBeVisible()
    expect(emitted().show).toEqual([['RKI']])
  })

  it('moves with the arrow keys, Home and End, and wraps around', async () => {
    renderTabs()
    const tablist = screen.getByRole('tablist')

    await fireEvent.keyDown(tablist, { key: 'ArrowRight' })
    expect(screen.getByRole('tab', { selected: true })).toHaveTextContent('RKI Panel')
    await fireEvent.keyDown(tablist, { key: 'ArrowRight' })
    expect(screen.getByRole('tab', { selected: true })).toHaveTextContent('GeMTeX')
    await fireEvent.keyDown(tablist, { key: 'End' })
    expect(screen.getByRole('tab', { selected: true })).toHaveTextContent('RKI Panel')
    await fireEvent.keyDown(tablist, { key: 'Home' })
    expect(screen.getByRole('tab', { selected: true })).toHaveTextContent('GeMTeX')
  })

  it('links each tab to its panel', () => {
    renderTabs()

    const tab = screen.getByRole('tab', { name: 'RKI Panel' })
    const panel = document.getElementById(tab.getAttribute('aria-controls')!)!
    expect(panel).toHaveAttribute('role', 'tabpanel')
    expect(panel).toHaveAttribute('aria-labelledby', tab.id)
    expect(tab.id).toBe('test-tab-RKI')
  })
})
