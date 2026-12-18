import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { fireEvent, render, screen } from '@testing-library/vue'
import ElementPlus from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import { ref } from 'vue'
import ConfiguredDataHolders from '@/pages/Proposals/Variables/ConfiguredDataHolders.vue'
import { useOfferedDataSourcesStore } from '@/stores/offered-data-sources/offered-data-sources.store'
import { DataSourceConfigStatus, VariableMethod, type IOfferedDataSource } from '@/types/data-source-config.types'
import type { IConfiguredDataSourcePart } from '@/types/proposal.types'

const getOfferedOne = vi.fn()

vi.mock('@/services/data-source-config/data-source-config.service', () => ({
  DataSourceConfigService: vi.fn().mockImplementation(() => ({ getOfferedOne })),
}))
vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({ t: (key: string) => key, locale: ref('en') })),
}))

const holder = (id: string, en: string) => ({ _id: id, name: { en } })

const dataSource = (key: string, holders: { _id: string; name: { en: string } }[]): IOfferedDataSource => ({
  key,
  shortName: key,
  name: { en: `${key} cohort` },
  variableMethod: VariableMethod.A,
  formVersion: 1,
  status: DataSourceConfigStatus.Active,
  dataHolders: holders,
})

const renderPart = async (parts: IConfiguredDataSourcePart[], readOnly = false) => {
  const result = render(ConfiguredDataHolders, {
    props: { modelValue: parts, readOnly },
    global: { plugins: [ElementPlus], mocks: { $t: (key: string) => key } },
  })
  await flushPromises()
  return result
}

const box = (testId: string) => screen.getByTestId(testId).querySelector('input') as HTMLInputElement
const lastEmitted = (emitted: Record<string, unknown[]>) =>
  (emitted['update:modelValue'].at(-1) as IConfiguredDataSourcePart[][])[0]

describe('ConfiguredDataHolders (page 3, FDPG-26)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    useOfferedDataSourcesStore().configuredByKey = {
      GEMTEX: dataSource('GEMTEX', [holder('h1', 'Leipzig'), holder('h2', 'Munich'), holder('h3', 'Jena')]),
      ONE: dataSource('ONE', [holder('h1', 'Leipzig')]),
    }
  })

  it('offers "All data holders", ticked by default, with every data holder ticked', async () => {
    await renderPart([{ key: 'GEMTEX', formVersion: 1 }])

    expect(box('configured-data-holders-all').checked).toBe(true)
    expect(['h1', 'h2', 'h3'].every((id) => box(`configured-data-holders-${id}`).checked)).toBe(true)
  })

  it('shows nothing for a data source with one data holder', async () => {
    await renderPart([{ key: 'ONE', formVersion: 1 }])

    expect(screen.queryByTestId('configured-data-holders-ONE')).toBeNull()
  })

  it('narrows the choice when one data holder is unticked', async () => {
    const { emitted } = await renderPart([{ key: 'GEMTEX', formVersion: 1 }])

    await fireEvent.click(box('configured-data-holders-h2'))

    expect(lastEmitted(emitted())).toEqual([{ key: 'GEMTEX', formVersion: 1, dataHolderIds: ['h1', 'h3'] }])
  })

  it('goes back to "All data holders" with the "All" box', async () => {
    const { emitted } = await renderPart([{ key: 'GEMTEX', formVersion: 1, dataHolderIds: ['h1', 'h3'] }])
    expect(box('configured-data-holders-all').checked).toBe(false)

    await fireEvent.click(box('configured-data-holders-all'))
    expect(lastEmitted(emitted())).toEqual([{ key: 'GEMTEX', formVersion: 1 }])
  })

  it('reads every data holder ticked again as "All data holders"', async () => {
    const { emitted } = await renderPart([{ key: 'GEMTEX', formVersion: 1, dataHolderIds: ['h1', 'h3'] }])

    await fireEvent.click(box('configured-data-holders-h2'))
    expect(lastEmitted(emitted())).toEqual([{ key: 'GEMTEX', formVersion: 1 }])
  })

  it('keeps at least one data holder ticked', async () => {
    await renderPart([{ key: 'GEMTEX', formVersion: 1, dataHolderIds: ['h3'] }])

    expect(box('configured-data-holders-h3').disabled).toBe(true)
    expect(box('configured-data-holders-h1').disabled).toBe(false)
  })

  it('changes nothing on an application that can no longer change', async () => {
    await renderPart([{ key: 'GEMTEX', formVersion: 1, dataHolderIds: ['h1', 'h3'] }], true)

    expect(['all', 'h1', 'h2', 'h3'].every((id) => box(`configured-data-holders-${id}`).disabled)).toBe(true)
  })
})
