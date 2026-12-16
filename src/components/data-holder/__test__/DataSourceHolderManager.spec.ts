import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { fireEvent, render, screen } from '@testing-library/vue'
import ElementPlus from 'element-plus'
import { ref } from 'vue'
import DataSourceHolderManager from '@/components/data-holder/DataSourceHolderManager.vue'
import { DataHolderSource } from '@/types/data-holder.types'
import { DataSourceChangeAction, type IDataSourceHolders } from '@/types/data-source-config.types'

const getHolders = vi.fn()
const getHolderCandidates = vi.fn()
const getHolderPeople = vi.fn()
const addHolders = vi.fn()
const removeHolder = vi.fn()
const setHolderPeople = vi.fn()
const showErrorMessage = vi.fn()
const showSuccessMessage = vi.fn()

vi.mock('@/services/data-source-config/data-source-config.service', () => ({
  DataSourceConfigService: vi.fn().mockImplementation(() => ({
    getHolders,
    getHolderCandidates,
    getHolderPeople,
    addHolders,
    removeHolder,
    setHolderPeople,
  })),
}))
vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({
    t: (key: string, values?: Record<string, unknown>) => (values ? `${key} ${JSON.stringify(values)}` : key),
    locale: ref('en'),
  })),
}))
vi.mock('@/composables/use-notifications', () => ({
  default: vi.fn(() => ({ showErrorMessage, showSuccessMessage })),
}))

const page = (extra: Partial<IDataSourceHolders> = {}): IDataSourceHolders => ({
  key: 'GEMTEX',
  shortName: 'GeMTeX',
  peopleUnavailable: false,
  holders: [
    { _id: 'h1', name: { en: 'Consortium' }, source: DataHolderSource.Manual, first: true, people: [] },
    {
      _id: 'h2',
      name: { en: 'Leipzig' },
      source: DataHolderSource.Import,
      importFileName: 'holders.xlsx',
      first: false,
      addedAt: '2026-12-10T10:00:00Z',
      addedByName: 'Nora',
      people: [{ id: 'k-alice', username: 'alice', firstName: 'Alice', lastName: 'A', hasAccess: true }],
    },
  ],
  changes: [
    {
      at: '2026-12-10T10:00:00Z',
      action: DataSourceChangeAction.People,
      byName: 'Nora',
      dataHolderName: { en: 'Leipzig' },
      peopleAdded: [{ id: 'k-alice', name: 'Alice A' }],
    },
  ],
  ...extra,
})

const dialogStub = {
  props: ['title', 'modelValue'],
  template: '<div v-if="modelValue" role="dialog"><h3>{{ title }}</h3><slot /><slot name="footer" /></div>',
}

const renderManager = async () => {
  render(DataSourceHolderManager, {
    props: { dataSourceKey: 'GEMTEX' },
    global: { plugins: [ElementPlus], stubs: { ElDialog: dialogStub } },
  })
  await flushPromises()
}

describe('DataSourceHolderManager.vue (FDPG-57)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getHolders.mockResolvedValue(page())
    getHolderCandidates.mockResolvedValue([{ _id: 'h3', name: { en: 'Jena' } }])
    getHolderPeople.mockResolvedValue([
      { id: 'k-alice', username: 'alice', firstName: 'Alice', lastName: 'A', hasAccess: true },
      { id: 'k-bob', username: 'bob', hasAccess: true },
    ])
    addHolders.mockResolvedValue(page())
    removeHolder.mockResolvedValue(page())
    setHolderPeople.mockResolvedValue(page())
  })

  it('shows the data holders, the first one marked, their people and the changes', async () => {
    await renderManager()

    expect(getHolders).toHaveBeenCalledWith('GEMTEX')
    expect(screen.getByTestId('holder-first-h1')).toBeTruthy()
    expect(screen.getByTestId('holder-person-k-alice').textContent).toContain('Alice A')
    expect(screen.getByText(/holders.xlsx/)).toBeTruthy()
    expect(screen.getByTestId(`change-${DataSourceChangeAction.People}`)).toBeTruthy()
    expect(screen.getByText(/Alice A/, { selector: '.muted.small' })).toBeTruthy()
  })

  it('cannot remove the first data holder', async () => {
    await renderManager()
    expect((screen.getByTestId('holder-remove-h1') as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByTestId('holder-remove-h2') as HTMLButtonElement).disabled).toBe(false)
  })

  it('adds data holders picked from the shared list', async () => {
    await renderManager()
    await fireEvent.click(screen.getByTestId('holders-add-open'))
    await flushPromises()

    expect(getHolderCandidates).toHaveBeenCalledWith('GEMTEX')
    await fireEvent.click(screen.getByTestId('holders-add-pick-h3').querySelector('input') as HTMLInputElement)
    await fireEvent.click(screen.getByTestId('holders-add-confirm'))
    await flushPromises()

    expect(addHolders).toHaveBeenCalledWith('GEMTEX', ['h3'])
    expect(showSuccessMessage).toHaveBeenCalled()
  })

  it('names the people who lose their mapping before removing a data holder', async () => {
    await renderManager()
    await fireEvent.click(screen.getByTestId('holder-remove-h2'))

    expect(screen.getByTestId('holders-remove-people').textContent).toContain('Alice A')
    await fireEvent.click(screen.getByTestId('holders-remove-confirm'))
    await flushPromises()

    expect(removeHolder).toHaveBeenCalledWith('GEMTEX', 'h2')
  })

  it('assigns people from the DataSourceMember accounts with the key', async () => {
    await renderManager()
    await fireEvent.click(screen.getByTestId('holder-people-h2'))
    await flushPromises()

    expect(getHolderPeople).toHaveBeenCalledWith('GEMTEX')
    await fireEvent.click(screen.getByTestId('holders-people-pick-k-bob').querySelector('input') as HTMLInputElement)
    await fireEvent.click(screen.getByTestId('holders-people-save'))
    await flushPromises()

    expect(setHolderPeople).toHaveBeenCalledWith('GEMTEX', 'h2', ['k-alice', 'k-bob'])
  })

  it('saves nothing when the people did not change', async () => {
    await renderManager()
    await fireEvent.click(screen.getByTestId('holder-people-h2'))
    await flushPromises()
    await fireEvent.click(screen.getByTestId('holders-people-save'))
    await flushPromises()

    expect(setHolderPeople).not.toHaveBeenCalled()
    expect(showSuccessMessage).toHaveBeenCalledWith('admin.dsHolders_noChange')
  })

  it('says so when Keycloak cannot be read', async () => {
    getHolders.mockResolvedValue(page({ peopleUnavailable: true }))
    await renderManager()
    expect(screen.getByTestId('holders-people-unavailable')).toBeTruthy()
  })
})
