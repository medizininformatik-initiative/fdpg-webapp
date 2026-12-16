import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { fireEvent, render, screen } from '@testing-library/vue'
import ElementPlus, { ElMessageBox } from 'element-plus'
import { AxiosError, AxiosHeaders } from 'axios'
import { reactive, ref } from 'vue'
import AdminRegistryDetail from '@/pages/Admin/AdminRegistryDetail.vue'
import { DataHolderSource } from '@/types/data-holder.types'
import {
  DataSourceConfigStatus,
  ReadinessItem,
  ReadinessState,
  VariableMethod,
  WithdrawnChoice,
  type IDataSourceConfig,
} from '@/types/data-source-config.types'
import { RouteName } from '@/types/route-name.enum'

const getOne = vi.fn()
const update = vi.fn()
const changeKey = vi.fn()
const getAccounts = vi.fn()
const setActive = vi.fn()
const getReadiness = vi.fn()
const decideWithdrawn = vi.fn()
const push = vi.fn()
const getAll = vi.fn()
const getByExternalIdentifier = vi.fn()
const replace = vi.fn()
const route = reactive({ params: { key: 'GEMTEX' } as Record<string, string> })
const showErrorMessage = vi.fn()

vi.mock('@/services/data-source-config/data-source-config.service', () => ({
  DataSourceConfigService: vi.fn().mockImplementation(() => ({
    getOne,
    update,
    changeKey,
    getAccounts,
    setActive,
    getReadiness,
    decideWithdrawn,
  })),
}))
vi.mock('@/services/data-holder/data-holder.service', () => ({
  DataHolderService: vi.fn().mockImplementation(() => ({ getAll })),
}))
vi.mock('@/services/data-source/data-source.service', () => ({
  DataSourceService: vi.fn().mockImplementation(() => ({ getByExternalIdentifier })),
}))
vi.mock('vue-router', () => ({ useRouter: vi.fn(() => ({ replace, push })), useRoute: vi.fn(() => route) }))
vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({ t: (key: string) => key, locale: ref('en') })),
}))
vi.mock('@/composables/use-notifications', () => ({
  default: vi.fn(() => ({ showErrorMessage, showSuccessMessage: vi.fn() })),
}))

const httpError = (status: number) =>
  new AxiosError('Request failed', String(status), undefined, undefined, {
    status,
    statusText: '',
    data: {},
    headers: {},
    config: { headers: new AxiosHeaders() },
  })

const dataSource = (extra: Partial<IDataSourceConfig> = {}): IDataSourceConfig => ({
  key: 'GEMTEX',
  shortName: 'GeMTeX',
  name: { en: 'GeMTeX cohort', de: 'GeMTeX-Kohorte' },
  variableMethod: VariableMethod.A,
  firstDataHolderId: 'h1',
  dataHolderIds: ['h1'],
  status: DataSourceConfigStatus.InSetup,
  hubExternalIdentifier: 'nfdi4health-200',
  ...extra,
})

const dialogStub = {
  props: ['title', 'modelValue'],
  template: '<div v-if="modelValue"><h3>{{ title }}</h3><slot /><slot name="footer" /></div>',
}

const renderPage = async () => {
  render(AdminRegistryDetail, { global: { plugins: [ElementPlus], stubs: { ElDialog: dialogStub } } })
  await flushPromises()
}

describe('AdminRegistryDetail.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    route.params = { key: 'GEMTEX' }
    getOne.mockResolvedValue(dataSource())
    getAll.mockResolvedValue([
      {
        _id: 'h1',
        name: { en: 'Charité' },
        source: DataHolderSource.Manual,
        usedBy: { dataSourceKeys: [], hubRecords: [] },
      },
    ])
    getByExternalIdentifier.mockResolvedValue({
      externalIdentifier: 'nfdi4health-200',
      keywords: ['genomics'],
      contributorOrganisations: [{ name: 'University of Leipzig' }],
    })
    getAccounts.mockResolvedValue([])
    getReadiness.mockResolvedValue({
      variablesNeeded: true,
      steps: [
        { item: ReadinessItem.DataSourceAdminAccount, state: ReadinessState.Done },
        { item: ReadinessItem.VariablesReleased, state: ReadinessState.Missing },
        { item: ReadinessItem.FormVersionReleased, state: ReadinessState.Missing },
        { item: 'ACTIVE', state: ReadinessState.Missing },
      ],
    })
  })

  it('shows the data source with its Hub details and first data holder', async () => {
    await renderPage()

    expect(getOne).toHaveBeenCalledWith('GEMTEX')
    expect(screen.getByTestId('detail-key')).toHaveTextContent('GEMTEX')
    expect(screen.getAllByText('Charité').length).toBeGreaterThan(0)
    expect(screen.getByText('genomics')).toBeInTheDocument()
    expect(screen.getByText('University of Leipzig')).toBeInTheDocument()
  })

  it('shows the date the Hub record was withdrawn and no Hub details', async () => {
    getOne.mockResolvedValue(dataSource({ hubWithdrawnAt: '2026-12-09T00:00:00Z' }))
    await renderPage()

    expect(screen.getByTestId('detail-withdrawn')).toBeInTheDocument()
    expect(getByExternalIdentifier).not.toHaveBeenCalled()
  })

  it('offers the key change only while the data source is in setup', async () => {
    getOne.mockResolvedValue(dataSource({ status: DataSourceConfigStatus.Paused }))
    await renderPage()

    expect(screen.queryByTestId('detail-change-key')).not.toBeInTheDocument()
    expect(screen.getByText('admin.registryDetail_keyFixed')).toBeInTheDocument()
  })

  it('warns about the accounts that hold the key and changes it', async () => {
    getAccounts.mockResolvedValue([
      { username: 'dsadmin-gemtex', firstName: 'Dana', lastName: 'Admin', roles: ['DataSourceAdmin'] },
    ])
    changeKey.mockResolvedValue(dataSource({ key: 'GEMTEX_2' }))
    await renderPage()

    await fireEvent.click(screen.getByTestId('detail-change-key'))
    await flushPromises()

    expect(getAccounts).toHaveBeenCalledWith('GEMTEX')
    expect(screen.getByTestId('key-change-accounts')).toHaveTextContent('dsadmin-gemtex')
    expect(screen.getByTestId('key-change-save')).toBeDisabled()

    await fireEvent.update(screen.getByTestId('key-change-input'), 'gemtex_2')
    await fireEvent.click(screen.getByTestId('key-change-save'))
    await flushPromises()

    expect(changeKey).toHaveBeenCalledWith('GEMTEX', 'GEMTEX_2')
    expect(replace).toHaveBeenCalledWith({ name: RouteName.AdminRegistryDetail, params: { key: 'GEMTEX_2' } })
  })

  it('says when the new key is taken or the key became fixed', async () => {
    changeKey.mockRejectedValue(httpError(409))
    await renderPage()

    await fireEvent.click(screen.getByTestId('detail-change-key'))
    await flushPromises()
    expect(screen.getByTestId('key-change-no-accounts')).toBeInTheDocument()

    await fireEvent.update(screen.getByTestId('key-change-input'), 'OTHER')
    await fireEvent.click(screen.getByTestId('key-change-save'))
    await flushPromises()

    expect(showErrorMessage).toHaveBeenCalledWith('admin.registryDetail_keyTakenOrFixed')
  })

  it('asks before the first switch-on, then switches the data source on', async () => {
    const confirm = vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    setActive.mockResolvedValue(dataSource({ status: DataSourceConfigStatus.Active }))
    await renderPage()

    await fireEvent.click(screen.getByTestId('detail-active'))
    await flushPromises()

    expect(confirm).toHaveBeenCalledWith('admin.registryDetail_firstSwitchOn', expect.anything(), expect.anything())
    expect(setActive).toHaveBeenCalledWith('GEMTEX', true)
    expect(screen.getByTestId('detail-status')).toHaveTextContent(
      `admin.registry_status_${DataSourceConfigStatus.Active}`,
    )
  })

  it('does not switch on when Admin cancels the first switch-on', async () => {
    vi.spyOn(ElMessageBox, 'confirm').mockRejectedValue('cancel')
    await renderPage()

    await fireEvent.click(screen.getByTestId('detail-active'))
    await flushPromises()

    expect(setActive).not.toHaveBeenCalled()
  })

  it('names what is missing when the data source cannot be switched on yet (FDPG-26)', async () => {
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    const error = httpError(409)
    error.response!.data = { missing: ['DATA_SOURCE_ADMIN_ACCOUNT', 'FORM_VERSION_RELEASED', 'SOMETHING_ELSE'] }
    setActive.mockRejectedValue(error)
    await renderPage()

    await fireEvent.click(screen.getByTestId('detail-active'))
    await flushPromises()

    expect(showErrorMessage).toHaveBeenCalledWith(
      'admin.registryDetail_notReady admin.registryDetail_missing_DATA_SOURCE_ADMIN_ACCOUNT ' +
        'admin.registryDetail_missing_FORM_VERSION_RELEASED',
    )
    expect(screen.getByTestId('detail-status')).toHaveTextContent(
      `admin.registry_status_${DataSourceConfigStatus.InSetup}`,
    )
  })

  it('switches an active data source off without asking', async () => {
    const confirm = vi.spyOn(ElMessageBox, 'confirm')
    getOne.mockResolvedValue(dataSource({ status: DataSourceConfigStatus.Active }))
    setActive.mockResolvedValue(dataSource({ status: DataSourceConfigStatus.Paused }))
    await renderPage()

    await fireEvent.click(screen.getByTestId('detail-active'))
    await flushPromises()

    expect(confirm).not.toHaveBeenCalled()
    expect(setActive).toHaveBeenCalledWith('GEMTEX', false)
  })

  it('saves the names and the description', async () => {
    update.mockImplementation(async (_key, changes) => dataSource(changes))
    await renderPage()

    await fireEvent.update(screen.getByTestId('detail-name-en'), ' GeMTeX cohort 2 ')
    await fireEvent.click(screen.getByTestId('detail-save'))
    await flushPromises()

    expect(update).toHaveBeenCalledWith('GEMTEX', {
      shortName: 'GeMTeX',
      name: { en: 'GeMTeX cohort 2', de: 'GeMTeX-Kohorte' },
      description: { en: undefined, de: undefined },
    })
  })

  it('hides the questionnaire everyone answered for a Method A data source (FDPG-31)', async () => {
    await renderPage()
    expect(screen.queryByTestId('detail-questionnaire-answered-by-all')).not.toBeInTheDocument()
  })

  it('saves the questionnaire everyone answered of a Method B data source (FDPG-31)', async () => {
    getOne.mockResolvedValue(dataSource({ variableMethod: VariableMethod.B }))
    update.mockImplementation(async (_key, changes) => dataSource({ variableMethod: VariableMethod.B, ...changes }))
    await renderPage()

    await fireEvent.update(screen.getByTestId('detail-questionnaire-answered-by-all'), ' SD ')
    await fireEvent.click(screen.getByTestId('detail-save'))
    await flushPromises()

    expect(update).toHaveBeenCalledWith('GEMTEX', expect.objectContaining({ questionnaireAnsweredByAll: 'SD' }))
  })

  it('lists "Before researchers see it" with the state of each step (FDPG-26)', async () => {
    await renderPage()

    expect(getReadiness).toHaveBeenCalledWith('GEMTEX')
    expect(screen.getByTestId(`readiness-${ReadinessItem.DataSourceAdminAccount}`).dataset.state).toBe(
      ReadinessState.Done,
    )
    expect(screen.getByTestId(`readiness-${ReadinessItem.VariablesReleased}`).dataset.state).toBe(ReadinessState.Missing)
    expect(screen.getByTestId('readiness-ACTIVE')).toBeInTheDocument()
  })

  it('keeps the page usable when the readiness cannot be read', async () => {
    getReadiness.mockRejectedValue(httpError(500))
    await renderPage()
    expect(screen.getByTestId('detail-readiness-failed')).toBeInTheDocument()
    expect(screen.getByTestId('detail-key')).toHaveTextContent('GEMTEX')
  })

  it('lists every data holder and opens "Change data holders and people" (FDPG-57)', async () => {
    getOne.mockResolvedValue(dataSource({ dataHolderIds: ['h1', 'h2'] }))
    getAll.mockResolvedValue([
      { _id: 'h1', name: { en: 'Charité' }, source: DataHolderSource.Manual, usedBy: { dataSourceKeys: [], hubRecords: [] } },
      { _id: 'h2', name: { en: 'Leipzig' }, source: DataHolderSource.Manual, usedBy: { dataSourceKeys: [], hubRecords: [] } },
    ])
    await renderPage()

    expect(screen.getByTestId('detail-data-holders')).toHaveTextContent('Leipzig')
    await fireEvent.click(screen.getByTestId('detail-holders-edit'))
    expect(push).toHaveBeenCalledWith({ name: RouteName.AdminRegistryHolders, params: { key: 'GEMTEX' } })
  })

  it('offers no withdrawn choice while the Hub record is in the Hub', async () => {
    await renderPage()
    expect(screen.queryByTestId('detail-withdrawn-decision')).not.toBeInTheDocument()
  })

  it('"Keep visible" records the choice on a withdrawn record (FDPG-26)', async () => {
    getOne.mockResolvedValue(dataSource({ hubWithdrawnAt: '2026-12-09T00:00:00Z' }))
    decideWithdrawn.mockResolvedValue(
      dataSource({
        hubWithdrawnAt: '2026-12-09T00:00:00Z',
        withdrawnDecision: { choice: WithdrawnChoice.KeepVisible, at: '2026-12-16T00:00:00Z', byName: 'Ada' },
      }),
    )
    await renderPage()

    await fireEvent.click(screen.getByTestId('detail-keep-visible'))
    await flushPromises()

    expect(decideWithdrawn).toHaveBeenCalledWith('GEMTEX', WithdrawnChoice.KeepVisible)
    expect(screen.getByTestId('detail-withdrawn-choice')).toHaveTextContent(
      `admin.registryDetail_withdrawnChosen_${WithdrawnChoice.KeepVisible}`,
    )
  })

  it('"Hide" asks first, then pauses the data source through the API', async () => {
    getOne.mockResolvedValue(dataSource({ hubWithdrawnAt: '2026-12-09T00:00:00Z', status: DataSourceConfigStatus.Active }))
    decideWithdrawn.mockResolvedValue(dataSource({ status: DataSourceConfigStatus.Paused }))
    const confirm = vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    await renderPage()

    await fireEvent.click(screen.getByTestId('detail-hide'))
    await flushPromises()

    expect(confirm).toHaveBeenCalled()
    expect(decideWithdrawn).toHaveBeenCalledWith('GEMTEX', WithdrawnChoice.Hide)
    confirm.mockRestore()
  })

  it('"Hide" changes nothing when Admin cancels', async () => {
    getOne.mockResolvedValue(dataSource({ hubWithdrawnAt: '2026-12-09T00:00:00Z' }))
    const confirm = vi.spyOn(ElMessageBox, 'confirm').mockRejectedValue('cancel')
    await renderPage()

    await fireEvent.click(screen.getByTestId('detail-hide'))
    await flushPromises()

    expect(decideWithdrawn).not.toHaveBeenCalled()
    confirm.mockRestore()
  })
})
