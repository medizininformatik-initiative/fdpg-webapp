import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { fireEvent, render, screen } from '@testing-library/vue'
import ElementPlus from 'element-plus'
import { ref } from 'vue'
import HubRecordApproveDialog from '@/components/Admin/HubRecordApproveDialog.vue'
import { DataHolderSource, type IDataHolder } from '@/types/data-holder.types'
import { DataSourceOrigin, DataSourceStatus, Language, type IDataSource } from '@/types/data-source.types'

const create = vi.fn()
const updateStatus = vi.fn()
const showErrorMessage = vi.fn()

vi.mock('@/services/data-holder/data-holder.service', () => ({
  DataHolderService: vi.fn().mockImplementation(() => ({ create })),
}))
vi.mock('@/services/data-source/data-source.service', () => ({
  DataSourceService: vi.fn().mockImplementation(() => ({ updateStatus })),
}))
vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({ t: (key: string) => key, locale: ref('en') })),
}))
vi.mock('@/composables/use-notifications', () => ({
  default: vi.fn(() => ({ showErrorMessage, showSuccessMessage: vi.fn() })),
}))

const holder = (id: string, name: string): IDataHolder => ({
  _id: id,
  name: { en: name, de: name },
  source: DataHolderSource.Manual,
  usedBy: { dataSourceKeys: [], hubRecords: [] },
})

const record = (extra: Partial<IDataSource> = {}): IDataSource => ({
  _id: 'r1',
  externalIdentifier: 'nfdi4health-100',
  origin: DataSourceOrigin.NFDI4HEALTH,
  titles: [{ language: Language.EN, value: 'GeMTeX study' }],
  descriptions: [],
  collection: 'Studies',
  classification: 'Study',
  status: DataSourceStatus.PENDING,
  active: false,
  createdAt: new Date(),
  updatedAt: new Date(),
  contributorOrganisations: [
    { name: 'Charité', role: 'Sponsor' },
    { name: 'University of Leipzig', role: 'Principal investigator' },
  ],
  ...extra,
})

/** Element Plus dialogs teleport to the body; the stub renders the title and both slots in place. */
const dialogStub = {
  props: ['title', 'modelValue'],
  template: '<div v-if="modelValue"><h3>{{ title }}</h3><slot /><slot name="footer" /></div>',
}

const renderDialog = async (props: { record: IDataSource | null; dataHolders: IDataHolder[] }) => {
  const result = render(HubRecordApproveDialog, {
    props,
    global: { plugins: [ElementPlus], stubs: { ElDialog: dialogStub } },
  })
  await flushPromises()
  return result
}

describe('HubRecordApproveDialog.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    updateStatus.mockResolvedValue(undefined)
  })

  it('shows the contributors as help and marks the ones already in the list', async () => {
    await renderDialog({ record: record(), dataHolders: [holder('h1', 'Charité')] })

    expect(screen.getByText('admin.records.approveTitle')).toBeInTheDocument()
    expect(screen.getByText('admin.records.inTheList')).toBeInTheDocument()
    expect(screen.getByTestId('add-contributor-University of Leipzig')).toBeInTheDocument()
    expect(screen.queryByTestId('add-contributor-Charité')).not.toBeInTheDocument()
  })

  it('approves with the contributors already in the list chosen', async () => {
    const { emitted } = await renderDialog({ record: record(), dataHolders: [holder('h1', 'Charité')] })

    await fireEvent.click(screen.getByTestId('approve-only'))
    await flushPromises()

    expect(updateStatus).toHaveBeenCalledWith('nfdi4health-100', {
      status: DataSourceStatus.APPROVED,
      dataHolderIds: ['h1'],
    })
    expect(emitted().approved).toEqual([[false]])
  })

  it('takes a contributor over into the list and chooses it', async () => {
    create.mockResolvedValue(holder('h2', 'University of Leipzig'))
    const { emitted } = await renderDialog({ record: record(), dataHolders: [holder('h1', 'Charité')] })

    await fireEvent.click(screen.getByTestId('add-contributor-University of Leipzig'))
    await flushPromises()

    expect(create).toHaveBeenCalledWith({
      name: { en: 'University of Leipzig', de: 'University of Leipzig' },
      source: DataHolderSource.HubContributor,
      hubExternalIdentifier: 'nfdi4health-100',
    })
    expect(emitted().holderAdded).toHaveLength(1)

    await fireEvent.click(screen.getByTestId('approve-and-create'))
    await flushPromises()

    expect(updateStatus).toHaveBeenCalledWith('nfdi4health-100', {
      status: DataSourceStatus.APPROVED,
      dataHolderIds: ['h1', 'h2'],
    })
    expect(emitted().approved).toEqual([[true]])
  })

  it('cannot approve without a data holder', async () => {
    await renderDialog({ record: record({ contributorOrganisations: [] }), dataHolders: [holder('h1', 'Charité')] })

    expect(screen.getByTestId('approve-no-contributors')).toBeInTheDocument()
    expect(screen.getByTestId('approve-only')).toBeDisabled()
    expect(screen.getByTestId('approve-and-create')).toBeDisabled()
  })

  it('offers no "Approve and create data source" for the MII record', async () => {
    await renderDialog({
      record: record({ externalIdentifier: 'nfdi4health-29863' }),
      dataHolders: [holder('h1', 'Charité')],
    })

    expect(screen.getByTestId('approve-only')).toBeInTheDocument()
    expect(screen.queryByTestId('approve-and-create')).not.toBeInTheDocument()
  })

  it('reports a failed approval and stays open', async () => {
    updateStatus.mockRejectedValue(new Error('409'))
    const { emitted } = await renderDialog({ record: record(), dataHolders: [holder('h1', 'Charité')] })

    await fireEvent.click(screen.getByTestId('approve-only'))
    await flushPromises()

    expect(showErrorMessage).toHaveBeenCalledWith('admin.records.approveFailed')
    expect(emitted().approved).toBeUndefined()
  })
})
