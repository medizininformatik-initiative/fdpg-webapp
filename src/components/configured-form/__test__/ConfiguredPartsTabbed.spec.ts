import ConfiguredPartsTabbed from '@/components/configured-form/ConfiguredPartsTabbed.vue'
import type { ConfiguredSummaryPart } from '@/types/configured-print-part.types'
import { FormElementType } from '@/types/form-definition.types'
import { fireEvent, render, screen } from '@testing-library/vue'
import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'

vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({
    t: (key: string, params?: Record<string, unknown>) => (params ? `${key} ${Object.values(params).join(' ')}` : key),
    locale: ref('en'),
  })),
}))

const part = (key: string, shortName: string, answer: string): ConfiguredSummaryPart => ({
  key,
  formVersion: 1,
  shortName,
  form: {
    basicFields: [],
    elements: [{ fieldId: `${key}-q`, page: 4, order: 1, type: FormElementType.ShortText, label: { en: 'Cohort' } }],
    variables: {},
  },
  answers: { [`${key}-q`]: answer },
})

const PARTS = [part('GEMTEX', 'GeMTeX', 'Adults'), part('DIFE', 'DIfE', 'Children')]

describe('ConfiguredPartsTabbed.vue (decision 9, TMF row T-16)', () => {
  it('shows one numbered section with one tab per data source, named on the tab only', () => {
    render(ConfiguredPartsTabbed, { props: { parts: PARTS, number: 7 } })

    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('7. proposal.configuredSummary_partsTitle')
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent?.trim())).toEqual(['GeMTeX', 'DIfE'])
    expect(screen.queryByText(/proposal.configuredSummary_title/)).not.toBeInTheDocument()
  })

  it("shows the chosen data source's answers, numbered under the section", async () => {
    render(ConfiguredPartsTabbed, { props: { parts: PARTS, number: 7 } })

    expect(screen.getByText('Adults')).toBeVisible()
    expect(screen.getByText('Children')).not.toBeVisible()
    expect(screen.getByTestId('configured-part-summary-page-GEMTEX-3')).toHaveTextContent('7.1.')

    await fireEvent.click(screen.getByRole('tab', { name: 'DIfE' }))

    expect(screen.getByText('Children')).toBeVisible()
  })

  it("puts what else belongs to a part into that part's tab", () => {
    render(ConfiguredPartsTabbed, {
      props: { parts: PARTS },
      slots: { extra: '<template #extra="{ part }"><p>Waves of {{ part.key }}</p></template>' },
    })

    expect(screen.getByRole('tab', { name: 'GeMTeX' })).toBeInTheDocument()
    const panel = document.getElementById(screen.getByRole('tab', { name: 'DIfE' }).getAttribute('aria-controls')!)
    expect(panel).toHaveTextContent('Waves of DIFE')
  })

  it('shows nothing for an application without a configured part (MII, DIfE as today)', () => {
    render(ConfiguredPartsTabbed, { props: { parts: [] } })

    expect(screen.queryByTestId('configured-parts-tabbed')).not.toBeInTheDocument()
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
  })
})
