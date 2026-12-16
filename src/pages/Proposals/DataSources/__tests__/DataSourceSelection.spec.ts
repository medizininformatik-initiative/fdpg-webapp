import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { fireEvent, render, screen, within } from '@testing-library/vue'
import ElementPlus from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import { ref } from 'vue'
import DataSourceSelection from '@/pages/Proposals/DataSources/DataSourceSelection.vue'
import { mockDataSources } from '@/mocks/data-sources'
import { PlatformIdentifier } from '@/types/platform-identifier.enum'
import { DataSourceConfigStatus, VariableMethod, type IOfferedDataSource } from '@/types/data-source-config.types'
import type { IConfiguredDataSourcePart } from '@/types/proposal.types'

const getDataSources = vi.fn()
const getOffered = vi.fn()

vi.mock('@/services/config/config.service', () => ({
  ConfigService: vi.fn().mockImplementation(() => ({ getDataSources })),
}))
vi.mock('@/services/data-source-config/data-source-config.service', () => ({
  DataSourceConfigService: vi.fn().mockImplementation(() => ({ getOffered })),
}))
vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({
    t: (key: string, values?: Record<string, unknown>) => (values ? `${key} ${JSON.stringify(values)}` : key),
    locale: ref('en'),
  })),
}))
vi.mock('@/components/TaskViewer/TaskViewer.vue', () => ({ default: { template: '<div />' } }))

const holder = (id: string, en: string) => ({ _id: id, name: { en } })

const offered = (key: string, extra: Partial<IOfferedDataSource> = {}): IOfferedDataSource => ({
  key,
  shortName: key,
  name: { en: `${key} cohort` },
  description: { en: `About ${key}` },
  variableMethod: VariableMethod.C,
  formVersion: 2,
  status: DataSourceConfigStatus.Active,
  dataHolders: [holder('h1', 'DIfE Potsdam')],
  ...extra,
})

const renderPage = async (
  props: { modelValue?: PlatformIdentifier[]; configured?: IConfiguredDataSourcePart[]; proposalId?: string } = {},
) => {
  const result = render(DataSourceSelection, {
    props: { modelValue: [], proposalId: 'p1', ...props },
    global: { plugins: [ElementPlus], mocks: { $t: (key: string) => key } },
  })
  await flushPromises()
  return result
}

describe('DataSourceSelection (page 1, FDPG-26)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    getDataSources.mockResolvedValue(mockDataSources)
    getOffered.mockResolvedValue([
      offered('DIFE', {
        hubRecord: {
          externalIdentifier: 'nfdi4health-9',
          titles: [{ language: 'en', value: 'European Prospective Investigation into Cancer and Nutrition' }],
          descriptions: [{ language: 'en', value: 'A cohort study in Potsdam.' }],
          keywords: ['nutrition', 'cohort'],
        },
      }),
      offered('GEMTEX', {
        variableMethod: VariableMethod.A,
        dataHolders: [holder('h1', 'One'), holder('h2', 'Two'), holder('h3', 'Three')],
      }),
    ])
  })

  it("shows MII's card as today and never the retired built-in DIfE", async () => {
    await renderPage()

    expect(getDataSources).toHaveBeenCalled()
    expect(screen.getByText('proposal.mii_title')).toBeTruthy()
    expect(screen.queryByText('proposal.dife_title')).toBeNull()
  })

  it('lists each configured data source as a short row, the configured DIfE included', async () => {
    await renderPage()

    const dife = screen.getByTestId('configured-row-DIFE')
    expect(within(dife).getByText('DIFE cohort')).toBeTruthy()
    expect(within(dife).getByText('About DIFE')).toBeTruthy()
    expect(within(dife).getByTestId('configured-row-holder').textContent).toBe('DIfE Potsdam')
    expect(within(screen.getByTestId('configured-row-GEMTEX')).getByTestId('configured-row-holder').textContent).toBe(
      'proposal.severalDataHolders {"n":3}',
    )
  })

  it('adds a configured data source with the form version page 1 showed', async () => {
    const { emitted } = await renderPage()

    await fireEvent.click(within(screen.getByTestId('configured-row-DIFE')).getByTestId('configured-row-add'))

    expect(emitted()['update:configured']).toEqual([[[{ key: 'DIFE', formVersion: 2, answers: {} }]]])
  })

  it('refuses a mix: with a configured data source chosen, MII and the other rows cannot be added', async () => {
    const { container } = await renderPage({ configured: [{ key: 'DIFE', formVersion: 2 }] })

    expect(container.querySelector<HTMLButtonElement>('.data-source-item button')?.disabled).toBe(true)
    expect(
      (within(screen.getByTestId('configured-row-GEMTEX')).getByTestId('configured-row-add') as HTMLButtonElement)
        .disabled,
    ).toBe(true)
    expect(screen.getByTestId('data-source-mix-hint').textContent).toContain('proposal.dataSourceMixHint')
  })

  it('refuses a mix: with MII chosen, no configured data source can be added', async () => {
    await renderPage({ modelValue: [PlatformIdentifier.Mii] })

    const add = within(screen.getByTestId('configured-row-DIFE')).getByTestId('configured-row-add') as HTMLButtonElement
    expect(add.disabled).toBe(true)
    expect(screen.getByTestId('data-source-mix-hint')).toBeTruthy()
  })

  it('lets the researcher add a configured data source before the draft is saved; MII still waits for the save (FDPG-7)', async () => {
    const { emitted, container } = await renderPage({ proposalId: undefined })

    // An application to a configured data source needs no abbreviation, so adding one is what saves it.
    const add = within(screen.getByTestId('configured-row-DIFE')).getByTestId('configured-row-add') as HTMLButtonElement
    expect(add.disabled).toBe(false)
    await fireEvent.click(add)
    expect(emitted()['update:configured']).toEqual([[[{ key: 'DIFE', formVersion: 2, answers: {} }]]])

    // MII keeps today's rule: its card is added once the draft is saved with its abbreviation.
    expect(container.querySelector<HTMLButtonElement>('.data-source-item button')?.disabled).toBe(true)
  })

  it('shows the Hub record, every data holder and the variable method under "More info"', async () => {
    await renderPage()

    await fireEvent.click(within(screen.getByTestId('configured-row-DIFE')).getByTestId('configured-row-more-info'))
    await flushPromises()

    const info = screen.getByTestId('configured-row-info')
    expect(within(info).getByText('European Prospective Investigation into Cancer and Nutrition')).toBeTruthy()
    expect(within(info).getByText('A cohort study in Potsdam.')).toBeTruthy()
    expect(within(info).getByText('nutrition')).toBeTruthy()
    expect(within(info).getByTestId('configured-row-info-holders').textContent).toContain('DIfE Potsdam')
    expect(within(info).getByTestId('configured-row-info-method').textContent).toBe('proposal.variableMethodInfo_C')
  })

  it('hides the configured list while no data source is offered', async () => {
    getOffered.mockResolvedValue([])
    await renderPage()

    expect(screen.queryByTestId('configured-data-sources')).toBeNull()
    expect(screen.queryByTestId('data-source-mix-hint')).toBeNull()
  })

  describe('search, data-holder filter and "titles only" (FDPG-27)', () => {
    const DELAY_MS = 350
    const settle = async () => {
      await new Promise((resolve) => setTimeout(resolve, DELAY_MS))
      await flushPromises()
    }
    const searchInput = (container: Element) =>
      container.querySelector<HTMLInputElement>(
        'input[data-testid="data-source-search-input"], [data-testid="data-source-search-input"] input',
      ) as HTMLInputElement
    const type = async (container: Element, text: string) => {
      await fireEvent.update(searchInput(container), text)
      await settle()
    }
    const searchCalls = () => getOffered.mock.calls.filter(([filters]) => filters !== undefined)
    const miiShown = () => !!screen.queryByText('proposal.mii_title')

    it('shows the search for every applicant, MII applicants included, with the number of entries shown', async () => {
      await renderPage({ modelValue: [PlatformIdentifier.Mii] })

      expect(screen.getByTestId('data-source-search')).toBeTruthy()
      expect(screen.getByTestId('data-source-search-count').textContent).toContain(
        'proposal.dataSourceSearch_shown {"n":3}',
      )
      expect(miiShown()).toBe(true)
    })

    it('searches the configured data sources on the server and hides MII when it does not match', async () => {
      const { container } = await renderPage()
      getOffered.mockResolvedValue([offered('DIFE')])

      await type(container, 'nutrition')

      expect(searchCalls()).toEqual([[{ search: 'nutrition', titlesOnly: false }]])
      expect(screen.getByTestId('configured-row-DIFE')).toBeTruthy()
      expect(screen.queryByTestId('configured-row-GEMTEX')).toBeNull()
      expect(miiShown()).toBe(false)
      expect(screen.getByTestId('data-source-search-count').textContent).toContain('{"n":1}')
    })

    it('matches MII\'s card by its identifier, title and description, and "titles only" leaves the description out', async () => {
      const { container } = await renderPage()
      getOffered.mockResolvedValue([])

      await type(container, 'MII')
      expect(miiShown()).toBe(true)

      await type(container, 'mii_description')
      expect(miiShown()).toBe(true)

      await fireEvent.click(container.querySelector('.el-switch') as Element)
      await settle()
      expect(miiShown()).toBe(false)
      expect(searchCalls().at(-1)).toEqual([{ search: 'mii_description', titlesOnly: true }])

      await type(container, 'mii_title')
      expect(miiShown()).toBe(true)
    })

    const holderOptionTexts = async (container: Element) => {
      await fireEvent.click(container.querySelector('.data-source-search-holder .el-select__wrapper') as Element)
      await flushPromises()
      return [...document.querySelectorAll('.el-select-dropdown__item')].map((option) => option.textContent)
    }

    it('filters by data holder on the page, without asking the API; choosing one hides MII', async () => {
      const { container } = await renderPage()

      expect(await holderOptionTexts(container)).toEqual(['DIfE Potsdam (2)', 'Three (1)', 'Two (1)'])
      await fireEvent.click(screen.getByText('Two (1)'))
      await settle()

      expect(searchCalls()).toEqual([])
      expect(miiShown()).toBe(false)
      expect(screen.getByTestId('configured-row-GEMTEX')).toBeTruthy()
      expect(screen.queryByTestId('configured-row-DIFE')).toBeNull()
      expect(screen.getByTestId('data-source-search-count').textContent).toContain('{"n":1}')
    })

    it("counts the data holders over the search's answer, not narrowed by the chosen data holder", async () => {
      const { container } = await renderPage()
      await holderOptionTexts(container)
      await fireEvent.click(screen.getByText('Two (1)'))
      await settle()
      getOffered.mockResolvedValue([offered('DIFE')])

      await type(container, 'nutrition')

      expect(searchCalls()).toEqual([[{ search: 'nutrition', titlesOnly: false }]])
      expect(await holderOptionTexts(container)).toEqual(['DIfE Potsdam (1)', 'Two (0)'])
      expect(screen.queryByTestId('configured-row-DIFE')).toBeNull()
      expect(screen.getByTestId('data-source-search-empty')).toBeTruthy()
    })

    it('gives the "Titles only" switch an accessible name', async () => {
      const { container } = await renderPage()

      expect(container.querySelector('.el-switch input')?.getAttribute('aria-label')).toBe(
        'proposal.dataSourceSearch_titlesOnly',
      )
    })

    it('says when nothing matches and clears the search on request', async () => {
      const { container } = await renderPage()
      getOffered.mockResolvedValue([])

      await type(container, '.*[a-z]+(')

      expect(screen.getByTestId('data-source-search-empty').textContent).toContain('proposal.dataSourceSearch_noMatch')
      expect(miiShown()).toBe(false)
      expect(screen.queryByTestId('configured-row-DIFE')).toBeNull()

      await fireEvent.click(screen.getByTestId('data-source-search-clear'))
      await settle()

      expect(screen.queryByTestId('data-source-search-empty')).toBeNull()
      expect(searchInput(container).value).toBe('')
      expect(document.activeElement).toBe(searchInput(container))
      expect(miiShown()).toBe(true)
      expect(screen.getByTestId('configured-row-DIFE')).toBeTruthy()
      expect(screen.getByTestId('configured-row-GEMTEX')).toBeTruthy()
    })

    it('claims no empty result while the search failed', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      const { container } = await renderPage()
      getOffered.mockRejectedValue(new Error('down'))

      await type(container, 'zebrafish')

      expect(screen.queryByTestId('data-source-search-empty')).toBeNull()
    })

    it('starts no search for white space alone, nor for "titles only" without words', async () => {
      const { container } = await renderPage()

      await type(container, '   ')
      await fireEvent.click(container.querySelector('.el-switch') as Element)
      await settle()

      expect(searchCalls()).toEqual([])
      expect(miiShown()).toBe(true)
      expect(screen.getByTestId('configured-row-GEMTEX')).toBeTruthy()
    })
  })
})
