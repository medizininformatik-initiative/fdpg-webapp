import { fireEvent, render, screen } from '@testing-library/vue'
import ElementPlus from 'element-plus'
import { ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import FinalCheckPage from '../FinalCheckPage.vue'
import { CreatPrposalSteps } from '@/types/create-proposal-steps.enum'
import { GuideState, type IDataSourceGuideTexts, type IFinalCheckPart, type IGuideVersion } from '@/types/guide.types'
import type { IFinalCheckConfirmation } from '@/types/proposal.types'

vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({
    t: (key: string, values?: Record<string, unknown>) => key + (values ? JSON.stringify(values) : ''),
    locale: ref('en'),
  })),
}))

const guide: IGuideVersion = {
  state: GuideState.Released,
  version: 4,
  blocks: [],
  statements: [
    { statementId: 's1', text: { en: '<p>I read the <a href="https://example.org" target="_blank">rules</a>.</p>' } },
    { statementId: 's2', text: { en: '<p>The data stays in the EU.</p>' } },
  ],
}
const steps = [
  CreatPrposalSteps.DataSources,
  CreatPrposalSteps.Guide,
  CreatPrposalSteps.Variables,
  CreatPrposalSteps.ProjectDetails,
  CreatPrposalSteps.FinalCheck,
]
const parts: IFinalCheckPart[] = [
  {
    key: 'shared',
    label: 'Shared questions',
    missing: [{ step: CreatPrposalSteps.ProjectDetails, prop: 'userProject.title', label: 'Project title' }],
  },
  { key: 'GEMTEX', label: 'GEMTEX', missing: [] },
]

const renderPage = (props: Record<string, unknown> = {}) =>
  render(FinalCheckPage, {
    props: {
      guide,
      parts,
      steps,
      nextVersion: 2,
      canDownload: true,
      isDownloadLoading: false,
      confirmedStatementIds: [],
      ...props,
    },
    global: { plugins: [ElementPlus] },
  })

describe('FinalCheckPage.vue (FDPG-6)', () => {
  it('shows a status line per part, with a link to each missing answer by its page number', async () => {
    const { emitted } = renderPage()

    expect(screen.getByTestId('final-check-part-GEMTEX')).toHaveTextContent('proposal.finalCheck_complete')
    const link = screen.getByTestId('final-check-missing-userProject.title')
    expect(link).toHaveTextContent('proposal.finalCheck_pageNumber{"page":4}')
    expect(screen.getByTestId('final-check-part-shared')).toHaveTextContent('Project title')
    // The question first, then its page in brackets: no line starts with a colon (17 December 2026).
    expect(link.closest('li')!.textContent!.replace(/\s+/g, ' ').trim()).toMatch(/^Project title \(.+\)$/)

    await fireEvent.click(link)
    expect(emitted().goToAnswer[0]).toEqual([parts[0].missing[0]])
  })

  it('ticks a statement by its box or its text, but not when the researcher opens a link in it', async () => {
    const { emitted } = renderPage()

    await fireEvent.click(screen.getByText('The data stays in the EU.'))
    expect(emitted()['update:confirmedStatementIds'][0]).toEqual([['s2']])

    await fireEvent.click(screen.getByText('rules'))
    expect(emitted()['update:confirmedStatementIds']).toHaveLength(1)

    await fireEvent.click(screen.getByRole('checkbox', { name: 'I read the rules.' }))
    expect(emitted()['update:confirmedStatementIds'][1]).toEqual([['s2', 's1']])

    await fireEvent.click(screen.getByText('The data stays in the EU.'))
    expect(emitted()['update:confirmedStatementIds'][2]).toEqual([['s1']])
  })

  it('says so when no statements are released, and offers the PDF', async () => {
    const { emitted } = renderPage({ guide: undefined })

    expect(screen.getByTestId('final-check-no-statements')).toBeInTheDocument()
    await fireEvent.click(screen.getByTestId('final-check-pdf'))
    expect(emitted().exportPdf).toHaveLength(1)
  })

  it('shows what was confirmed at the last hand-in while read-only', () => {
    const confirmation: IFinalCheckConfirmation = {
      proposalVersion: { mayor: 3, minor: 0 },
      guideVersion: 2,
      statements: [{ statementId: 'old', text: { en: '<p>An older statement.</p>' } }],
      confirmedAt: '2026-12-10T10:00:00Z',
      confirmedBy: 'u1',
    }
    renderPage({ disabled: true, confirmation })

    expect(screen.getByTestId('final-check-confirmed')).toHaveTextContent('"version":"3"')
    expect(screen.getByText('An older statement.')).toBeInTheDocument()
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  })
  it("lists each chosen data source's statements under its own heading next to the shared ones", async () => {
    const dataSources: IDataSourceGuideTexts[] = [
      {
        key: 'GEMTEX',
        label: 'GeMTeX',
        formVersion: 2,
        notes: [],
        statements: [{ statementId: 'g1', text: { en: '<p>I follow the GeMTeX rules.</p>' } }],
      },
      { key: 'EMPTY', label: 'Empty', formVersion: 1, notes: [], statements: [] },
    ]
    const { emitted } = renderPage({ dataSources, confirmedStatementIds: ['s1'] })

    expect(screen.getByTestId('final-check-statements-shared')).toHaveTextContent('proposal.finalCheck_statementsAll')
    expect(screen.getByTestId('final-check-statements-GEMTEX')).toHaveTextContent(
      'proposal.finalCheck_statementsOnlyFor{"name":"GeMTeX"}',
    )
    expect(screen.queryByTestId('final-check-statements-EMPTY')).not.toBeInTheDocument()

    await fireEvent.click(screen.getByText('I follow the GeMTeX rules.'))
    expect(emitted()['update:confirmedStatementIds'][0]).toEqual([['s1', 'g1']])
  })

  it('shows no group headings while only the shared statements apply', () => {
    renderPage()

    expect(screen.queryByText('proposal.finalCheck_statementsAll')).not.toBeInTheDocument()
  })

  it('shows the confirmed statements of each data source while read-only, and version 0.x for a first round', () => {
    const confirmation: IFinalCheckConfirmation = {
      proposalVersion: { mayor: 0, minor: 1 },
      statements: [],
      dataSources: [
        {
          key: 'GEMTEX',
          formVersion: 2,
          statements: [{ statementId: 'g1', text: { en: '<p>Confirmed for GeMTeX.</p>' } }],
        },
      ],
      confirmedAt: '2026-12-10T10:00:00Z',
      confirmedBy: 'u1',
    }
    renderPage({ disabled: true, confirmation })

    expect(screen.getByTestId('final-check-confirmed')).toHaveTextContent('"version":"0.1"')
    // TC-6.4: the date and the time of the confirmation (18 December 2026).
    expect(screen.getByTestId('final-check-confirmed').textContent).toMatch(/\d{2}\.\d{2}\.\d{4}, \d{2}:\d{2}/)
    expect(screen.getByTestId('final-check-confirmed-GEMTEX')).toHaveTextContent('Confirmed for GeMTeX.')
  })
})
