import { mount } from '@vue/test-utils'
import ConfiguredPartSummary from '../ConfiguredPartSummary.vue'
import type { ConfiguredSummaryPart } from '@/types/configured-print-part.types'
import { VariableMethod } from '@/types/data-source-config.types'
import { FormElementType, type IFormElement } from '@/types/form-definition.types'

vi.mock('vue-i18n', async () => {
  const { ref } = await import('vue')
  return {
    useI18n: vi.fn().mockImplementation(() => ({
      t: (key: string, values?: Record<string, unknown>) => key + (values ? JSON.stringify(values) : ''),
      locale: ref('en-US'),
    })),
  }
})

const element = (overrides: Partial<IFormElement>): IFormElement =>
  ({ page: 4, order: 0, label: { en: 'Question' }, ...overrides }) as IFormElement

const elements: IFormElement[] = [
  element({ fieldId: 'h', type: FormElementType.Heading, label: { en: 'About the cohort' } }),
  element({ fieldId: 'info', type: FormElementType.Info, order: 1, label: { en: 'Read me' } }),
  element({
    fieldId: 'kind',
    type: FormElementType.SingleChoice,
    order: 2,
    label: { en: 'Kind' },
    options: [
      { optionId: 'yes', label: { en: 'Yes' } },
      { optionId: 'no', label: { en: 'No' } },
    ],
  }),
  element({
    fieldId: 'why',
    type: FormElementType.ShortText,
    order: 3,
    label: { en: 'Why' },
    condition: { fieldId: 'kind', optionIds: ['yes'] },
  }),
  element({ fieldId: 'empty', type: FormElementType.LongText, order: 4, label: { en: 'Notes' } }),
  element({ fieldId: 'p6', type: FormElementType.Info, page: 6, label: { en: 'Only info' } }),
  element({ fieldId: 'p7', type: FormElementType.ShortText, page: 7, label: { en: 'Partners' } }),
]

const part = (overrides: Partial<ConfiguredSummaryPart> = {}): ConfiguredSummaryPart => ({
  key: 'GEMTEX',
  formVersion: 2,
  shortName: 'GeMTeX',
  name: { en: 'GeMTeX cohort' },
  variableMethod: VariableMethod.A,
  form: { basicFields: [], elements, variables: { freeTextLabel: { en: 'Which variables?' } } },
  variableFileName: 'marked.csv',
  answers: { kind: 'no', why: 'Stale answer', p7: 'Charité' },
  variableText: 'Age and sex',
  ...overrides,
})

/** The question and the answer of one row. */
const row = (wrapper: ReturnType<typeof mountWith>, fieldId: string) => {
  const found = wrapper.find(`[data-testid="configured-part-summary-answer-${fieldId}"]`)
  return [found.find('dt').text(), found.find('dd').text()]
}

const mountWith = (parts: ConfiguredSummaryPart[], props: Record<string, unknown> = {}) =>
  mount(ConfiguredPartSummary, { props: { parts, ...props } })

describe('ConfiguredPartSummary (review finding B4)', () => {
  it('shows nothing without parts', () => {
    expect(mountWith([]).find('section').exists()).toBe(false)
  })

  it('names the data source by its short name, else its name, else its key', () => {
    expect(mountWith([part()]).find('h2').text()).toBe('proposal.configuredSummary_title{"name":"GeMTeX"}')
    expect(
      mountWith([part({ shortName: undefined })])
        .find('h2')
        .text(),
    ).toContain('GeMTeX cohort')
    expect(
      mountWith([part({ shortName: undefined, name: undefined })])
        .find('h2')
        .text(),
    ).toContain('GEMTEX')
  })

  it('numbers each part when asked, and takes the heading level it is given', () => {
    const wrapper = mountWith([part(), part({ key: 'OTHER', shortName: 'Other' })], {
      numberFrom: 7,
      headline: 'h3',
    })
    expect(wrapper.findAll('h3').map((h3) => h3.text())).toEqual([
      '7. proposal.configuredSummary_title{"name":"GeMTeX"}',
      '8. proposal.configuredSummary_title{"name":"Other"}',
    ])
    expect(
      wrapper
        .findAll('h4')
        .map((h4) => h4.text())
        .slice(0, 3),
    ).toEqual(['7.1. sidebar.Variables', '7.2. sidebar.Casesohort', '7.3. sidebar.ProjectParticipants'])
  })

  it('shows page 3 with the marked file of Method A and the free text under the data source label', () => {
    const wrapper = mountWith([part()])
    const page3 = wrapper.find('[data-testid="configured-part-summary-page-GEMTEX-3"]')
    expect(page3.find('h3').text()).toBe('sidebar.Variables')
    expect(page3.text()).toContain('proposal.configuredSummary_markedFile')
    expect(wrapper.find('[data-testid="configured-part-summary-file-GEMTEX"]').text()).toBe('marked.csv')
    expect(page3.text()).toContain('Which variables?')
    expect(wrapper.find('[data-testid="configured-part-summary-free-text-GEMTEX"]').text()).toBe('Age and sex')
  })

  it('shows "-" for a missing marked file or free text, and no file row for other methods', () => {
    const empty = mountWith([part({ variableFileName: undefined, variableText: undefined })])
    expect(empty.find('[data-testid="configured-part-summary-file-GEMTEX"]').text()).toBe('-')
    expect(empty.find('[data-testid="configured-part-summary-free-text-GEMTEX"]').text()).toBe('-')

    const methodB = mountWith([part({ variableMethod: VariableMethod.B })])
    expect(methodB.find('[data-testid="configured-part-summary-file-GEMTEX"]').exists()).toBe(false)
  })

  it('uses the fixed free-text label of Method C', () => {
    const wrapper = mountWith([part({ variableMethod: VariableMethod.C })])
    expect(wrapper.find('[data-testid="configured-part-summary-page-GEMTEX-3"]').text()).toContain(
      'proposal.variables_freeTextLabelC',
    )
  })

  it('lists the asked questions with their answers, the headings, and leaves out info texts and hidden follow-ups', () => {
    const wrapper = mountWith([part()])
    const page4 = wrapper.find('[data-testid="configured-part-summary-page-GEMTEX-4"]')
    expect(page4.find('h3').text()).toBe('sidebar.Casesohort')
    expect(page4.find('[role="heading"]').text()).toBe('About the cohort')
    expect(page4.text()).not.toContain('Read me')
    expect(row(wrapper, 'kind')).toEqual(['Kind', 'No'])
    // "Why" is asked only after "Yes": its stale answer is not shown.
    expect(wrapper.find('[data-testid="configured-part-summary-answer-why"]').exists()).toBe(false)
    expect(row(wrapper, 'empty')).toEqual(['Notes', '-'])
  })

  it('shows a follow-up question once its trigger is chosen', () => {
    const wrapper = mountWith([part({ answers: { kind: 'yes', why: 'Research' } })])
    expect(row(wrapper, 'why')).toEqual(['Why', 'Research'])
  })

  it('shows only the pages that ask something, and page 3 always', () => {
    const wrapper = mountWith([part()])
    const pages = wrapper.findAll('[data-testid^="configured-part-summary-page-GEMTEX-"]')
    expect(pages.map((page) => page.attributes('data-testid')!.split('-').at(-1))).toEqual(['3', '4', '7'])
  })

  it('shows the data holders asked on page 3: "All data holders" or the chosen ones (FDPG-26)', () => {
    const holders = (wrapper: ReturnType<typeof mountWith>) =>
      wrapper.find('[data-testid="configured-part-summary-data-holders-GEMTEX"]')

    expect(holders(mountWith([part()])).exists()).toBe(false)
    expect(holders(mountWith([part({ dataHolderChoice: { all: true, names: [] } })])).text()).toBe(
      'proposal.dataSourceSearch_allDataHolders',
    )
    expect(
      holders(
        mountWith([part({ dataHolderChoice: { all: false, names: [{ en: 'Leipzig' }, { de: 'München' }] } })]),
      ).text(),
    ).toBe('Leipzig; München')
  })

  it('says the part could not be shown when its form could not be read', () => {
    const wrapper = mountWith([part({ form: undefined })])
    expect(wrapper.find('[data-testid="configured-part-summary-error-GEMTEX"]').text()).toBe(
      'proposal.configuredSummary_loadError',
    )
    expect(wrapper.find('[data-testid^="configured-part-summary-page-"]').exists()).toBe(false)
  })
})
