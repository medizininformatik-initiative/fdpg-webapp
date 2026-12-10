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

  it('lets the researcher add only once the draft is saved', async () => {
    await renderPage({ proposalId: undefined })

    const add = within(screen.getByTestId('configured-row-DIFE')).getByTestId('configured-row-add') as HTMLButtonElement
    expect(add.disabled).toBe(true)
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
})
