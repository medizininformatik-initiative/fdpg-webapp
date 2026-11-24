import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/vue'
import ElementPlus from 'element-plus'
import { createTestingPinia } from '@pinia/testing'
import { useProposalStore } from '@/stores/proposal/proposal.store'
import {
  DeliveryAcceptance,
  DeliveryInfoStatus,
  ProposalStatus,
  SubDeliveryStatus,
  type IDataDelivery,
  type IDeliveryInfo,
  type IProposal,
} from '@/types/proposal.types.ts'
import { merge } from 'lodash-es'
import ProjectDMSOverview from '@/components/DataDelivery/ProjectDMSOverview.vue'
import { useMockLocationStore } from '@/stores/locations/__mocks__/location.store'
import { Role } from '@/types/oidc.types'

const authState = vi.hoisted(() => ({ role: undefined as Role | undefined }))

vi.mock('@/stores/locations/location.store', () => ({
  useLocationStore: vi.fn().mockImplementation(() => useMockLocationStore),
}))

vi.mock('@/stores/auth/auth.store', () => ({
  useAuthStore: vi.fn().mockImplementation(() => ({
    singleKnownRole: authState.role,
  })),
}))

vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({
    t: (key: string) => key,
    locale: { value: 'de-DE' },
  })),
}))

const DELIVERY_ACTION_STATUSES = [
  ProposalStatus.ExpectDataDelivery,
  ProposalStatus.DataResearch,
  ProposalStatus.FinishedProject,
  ProposalStatus.ReadyToArchive,
  ProposalStatus.Archived,
]

// Text keys of the buttons, as returned by the i18n mock.
const EXTEND = 'dataDelivery.extendDelivery'
const CANCEL = 'dataDelivery.cancelDelivery'
const FORWARD = 'dataDelivery.forwardDelivery'
const REQUEST_NEW_DMS = 'dataDelivery.newDmsRequestAfterDelivery'
const MANUAL_ENTRY = 'dataDelivery.manualEntry'
const CREATE_FURTHER_DELIVERY = 'dataDelivery.createFurtherDataDelivery'
const RATE = 'dataDelivery.rateDelivery'
const COPY_RESULT_URL = 'dataDelivery.copyToClipboard'
const RESULTS_FETCHED = 'dataDelivery.resultsFetched'

const FDPG_ONLY_BUTTONS = [EXTEND, CANCEL, FORWARD, REQUEST_NEW_DMS, CREATE_FURTHER_DELIVERY]
const ALL_ACTION_BUTTONS = [...FDPG_ONLY_BUTTONS, MANUAL_ENTRY, RATE, COPY_RESULT_URL, RESULTS_FETCHED]

const buildDeliveryInfo = (overrides: Partial<IDeliveryInfo> = {}): IDeliveryInfo => ({
  _id: 'D-PENDING',
  name: 'Pending delivery',
  deliveryDate: new Date('2026-12-01T00:00:00.000Z'),
  status: DeliveryInfoStatus.PENDING,
  manualEntry: false,
  dms: 'UKL',
  lastSynced: new Date('2026-11-20T00:00:00.000Z'),
  subDeliveries: [{ _id: 'S-PENDING', location: 'UKHD', status: SubDeliveryStatus.ACCEPTED }],
  ...overrides,
})

const pendingDelivery = buildDeliveryInfo()

const deliveredDelivery = buildDeliveryInfo({
  _id: 'D-DELIVERED',
  name: 'Delivered delivery',
  status: DeliveryInfoStatus.WAITING_FOR_DATA_SET,
  forwardedOnDate: new Date('2026-11-01T00:00:00.000Z'),
  subDeliveries: [{ _id: 'S-DELIVERED', location: 'UKHD', status: SubDeliveryStatus.DELIVERED }],
})

const resultsAvailableDelivery = buildDeliveryInfo({
  _id: 'D-RESULTS',
  name: 'Results delivery',
  status: DeliveryInfoStatus.RESULTS_AVAILABLE,
  resultUrl: 'https://dsf.example.org/results/1',
  forwardedOnDate: new Date('2026-11-01T00:00:00.000Z'),
  subDeliveries: [{ _id: 'S-RESULTS', location: 'UKHD', status: SubDeliveryStatus.ACCEPTED }],
})

const canceledDelivery = buildDeliveryInfo({
  _id: 'D-CANCELED',
  name: 'Canceled delivery',
  status: DeliveryInfoStatus.CANCELED,
  forwardedOnDate: new Date('2026-11-01T00:00:00.000Z'),
  subDeliveries: [{ _id: 'S-CANCELED', location: 'UKHD', status: SubDeliveryStatus.CANCELED }],
})

const fetchedDelivery = buildDeliveryInfo({
  _id: 'D-FETCHED',
  name: 'Fetched delivery',
  status: DeliveryInfoStatus.FETCHED_BY_RESEARCHER,
  resultUrl: 'https://dsf.example.org/results/2',
  fetchedResultsOn: new Date('2026-11-10T00:00:00.000Z'),
  subDeliveries: [{ _id: 'S-FETCHED', location: 'UKHD', status: SubDeliveryStatus.ACCEPTED }],
})

const buildProposalWithDeliveries = (status: ProposalStatus, deliveryInfos: IDeliveryInfo[]): IProposal =>
  ({
    _id: 'P-DELIVERY',
    status,
    dataDelivery: {
      dataManagementSite: 'UKL',
      acceptance: DeliveryAcceptance.ACCEPTED,
      deliveryInfos,
      createdAt: '2026-10-01T00:00:00.000Z',
      updatedAt: '2026-11-01T00:00:00.000Z',
    } as IDataDelivery,
  }) as IProposal

const findButton = (text: string, container: HTMLElement = document.body) =>
  within(container)
    .queryAllByText(text)
    .map((element) => element.closest('button'))
    .filter((button): button is HTMLButtonElement => button !== null)

const expectButtonShown = (text: string, container?: HTMLElement) => {
  expect(findButton(text, container), text).not.toHaveLength(0)
}

const expectButtonNotShown = (text: string, container?: HTMLElement) => {
  expect(findButton(text, container), text).toHaveLength(0)
}

const getDeliveryItems = (container: Element) =>
  Array.from(container.querySelectorAll<HTMLElement>('.el-collapse-item'))

describe('ProjectDmsOverview.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    authState.role = Role.FdpgMember
  })

  it('renders section heading', () => {
    setup()

    const heading = screen.getByRole('heading', {
      name: 'dataDelivery.dataManagementSiteAbbreviation',
      level: 2,
    })
    expect(heading).toBeVisible()
  })

  it('renders MissingDataDeliverySetup when dataDelivery is undefined', () => {
    setup({
      proposal: { _id: 'P-1', dataDelivery: undefined } as IProposal,
    })

    expect(screen.getByTestId('missing-dms')).toBeVisible()
    expect(screen.queryByTestId('overview')).not.toBeInTheDocument()
    expect(screen.queryByTestId('request-new')).not.toBeInTheDocument()
  })

  it('renders MissingDataDeliverySetup when dataDelivery is null', () => {
    setup({
      proposal: { _id: 'P-2', dataDelivery: null } as IProposal,
    })

    expect(screen.getByTestId('missing-dms')).toBeVisible()
    expect(screen.queryByTestId('overview')).not.toBeInTheDocument()
    expect(screen.queryByTestId('request-new')).not.toBeInTheDocument()
  })

  it('renders DmsRequestOverview and RequestNewDms when dataDelivery exists', () => {
    setup({
      proposal: {
        _id: 'P-3',
        dataDelivery: {
          dataManagementSite: 'DMS Alpha',
          acceptance: 'PENDING',
          createdAt: '2025-01-08T00:00:00.000Z',
        },
      } as IProposal,
    })

    expect(screen.queryByTestId('missing-dms')).not.toBeInTheDocument()
    expect(screen.getByTestId('overview')).toBeVisible()
    expect(screen.getByTestId('request-new')).toBeVisible()
  })

  describe('delivery actions by project status', () => {
    it.each(DELIVERY_ACTION_STATUSES)('shows every FDPG delivery action in %s', (status) => {
      authState.role = Role.FdpgMember
      const { container } = setup({ proposal: buildProposalWithDeliveries(status, [pendingDelivery]) })

      expectButtonShown(REQUEST_NEW_DMS)
      expectButtonShown(MANUAL_ENTRY)
      expectButtonShown(CREATE_FURTHER_DELIVERY)

      const [pendingItem] = getDeliveryItems(container)
      expectButtonShown(EXTEND, pendingItem)
      expectButtonShown(CANCEL, pendingItem)
      expectButtonShown(FORWARD, pendingItem)
    })

    it.each([ProposalStatus.DataCorrupt, ProposalStatus.Contracting])(
      'shows no FDPG delivery action in %s',
      (status) => {
        authState.role = Role.FdpgMember
        setup({
          proposal: buildProposalWithDeliveries(status, [pendingDelivery, deliveredDelivery, resultsAvailableDelivery]),
        })

        ALL_ACTION_BUTTONS.forEach((text) => expectButtonNotShown(text))
      },
    )

    it.each([ProposalStatus.DataResearch, ProposalStatus.Archived])(
      'shows the data management site its actions in %s',
      async (status) => {
        authState.role = Role.DataManagementOffice
        setup({ proposal: buildProposalWithDeliveries(status, [deliveredDelivery]) })

        expectButtonShown(MANUAL_ENTRY)

        await screen.findAllByText(RATE)
        const [rateButton] = findButton(RATE)
        expect(rateButton).toBeDefined()
        expect(rateButton).not.toBeDisabled()

        FDPG_ONLY_BUTTONS.forEach((text) => expectButtonNotShown(text))
        expectButtonNotShown(COPY_RESULT_URL)
        expectButtonNotShown(RESULTS_FETCHED)
      },
    )

    it.each([ProposalStatus.DataResearch, ProposalStatus.Archived])(
      'shows the researcher the result actions in %s',
      (status) => {
        authState.role = Role.Researcher
        setup({ proposal: buildProposalWithDeliveries(status, [resultsAvailableDelivery]) })

        expectButtonShown(COPY_RESULT_URL)
        expectButtonShown(RESULTS_FETCHED)

        FDPG_ONLY_BUTTONS.forEach((text) => expectButtonNotShown(text))
        expectButtonNotShown(MANUAL_ENTRY)
        expectButtonNotShown(RATE)
      },
    )

    it('keeps the FDPG-only actions from the role DataSourceMember', () => {
      authState.role = Role.DataSourceMember
      setup({
        proposal: buildProposalWithDeliveries(ProposalStatus.DataResearch, [pendingDelivery, resultsAvailableDelivery]),
      })

      expectButtonShown(COPY_RESULT_URL)
      expectButtonShown(RESULTS_FETCHED)
      FDPG_ONLY_BUTTONS.forEach((text) => expectButtonNotShown(text))
      expectButtonNotShown(MANUAL_ENTRY)
    })

    it.each([ProposalStatus.DataResearch, ProposalStatus.Archived])(
      'shows no actions on closed deliveries in %s',
      (status) => {
        authState.role = Role.FdpgMember
        const { container } = setup({
          proposal: buildProposalWithDeliveries(status, [canceledDelivery, fetchedDelivery, pendingDelivery]),
        })

        const [canceledItem, fetchedItem, pendingItem] = getDeliveryItems(container)

        ;[canceledItem, fetchedItem].forEach((item) => {
          ;[EXTEND, CANCEL, FORWARD, COPY_RESULT_URL, RESULTS_FETCHED].forEach((text) =>
            expectButtonNotShown(text, item),
          )
        })

        expectButtonShown(EXTEND, pendingItem)
        expectButtonShown(CANCEL, pendingItem)
        expectButtonShown(FORWARD, pendingItem)
      },
    )

    describe.each([Role.UacMember, Role.DizMember])('role %s', (role) => {
      it.each(Object.values(ProposalStatus))('shows no delivery action in %s', (status) => {
        authState.role = role
        setup({
          proposal: buildProposalWithDeliveries(status, [pendingDelivery, deliveredDelivery, resultsAvailableDelivery]),
        })

        ALL_ACTION_BUTTONS.forEach((text) => expectButtonNotShown(text))
      })
    })
  })

  describe('the DIZ member view', () => {
    // The API sends a DIZ member only its own row, the counts and no result link.
    const dizDelivery = buildDeliveryInfo({
      _id: 'D-DIZ',
      name: 'DIZ delivery',
      status: DeliveryInfoStatus.RESULTS_AVAILABLE,
      forwardedOnDate: new Date('2026-11-01T00:00:00.000Z'),
      subDeliveries: [{ _id: 'S-DIZ', location: 'UKT', status: SubDeliveryStatus.DELIVERED }],
      deliveredLocationCount: 3,
      locationCount: 8,
    })

    it.each([ProposalStatus.ExpectDataDelivery, ProposalStatus.DataResearch, ProposalStatus.Archived])(
      'shows the heading and the count line without any action in %s',
      (status) => {
        authState.role = Role.DizMember
        const { container } = setup({ proposal: buildProposalWithDeliveries(status, [dizDelivery]) })

        expect(screen.getByRole('heading', { name: 'dataDelivery.dataDelivery', level: 2 })).toBeVisible()
        expect(screen.getByTestId('delivered-count')).toHaveTextContent('dataDelivery.deliveredLocationsCount')
        ALL_ACTION_BUTTONS.forEach((text) => expectButtonNotShown(text))
        expect(container.querySelector('a')).toBeNull()
      },
    )

    it('shows nothing for a location in no delivery', () => {
      authState.role = Role.DizMember
      const { container } = setup({ proposal: buildProposalWithDeliveries(ProposalStatus.ExpectDataDelivery, []) })

      expect(screen.queryByRole('heading')).not.toBeInTheDocument()
      expect(container.querySelector('section')).toBeNull()
    })

    it('shows the delivery list but not the data management site request while the site has not accepted', () => {
      authState.role = Role.DizMember
      const proposal = buildProposalWithDeliveries(ProposalStatus.ExpectDataDelivery, [dizDelivery])
      proposal.dataDelivery!.acceptance = DeliveryAcceptance.PENDING

      setup({ proposal })

      expect(screen.getByRole('heading', { name: 'dataDelivery.dataDelivery', level: 2 })).toBeVisible()
      expect(screen.getByTestId('delivered-count')).toBeInTheDocument()
      expect(screen.queryByText('dataDelivery.dataManagementSiteAbbreviation')).not.toBeInTheDocument()
      expect(screen.queryByTestId('overview')).not.toBeInTheDocument()
      expect(screen.queryByTestId('missing-dms')).not.toBeInTheDocument()
    })

    it('shows no count line to an FDPG member', () => {
      authState.role = Role.FdpgMember
      setup({ proposal: buildProposalWithDeliveries(ProposalStatus.ExpectDataDelivery, [dizDelivery]) })

      expect(screen.getByRole('heading', { name: 'dataDelivery.dataDelivery', level: 2 })).toBeVisible()
      expect(screen.queryByTestId('delivered-count')).not.toBeInTheDocument()
    })
  })
})

interface SetupInput {
  proposal: IProposal
}

const MissingStub = { name: 'MissingDataDeliverySetup', template: `<div data-testid="missing-dms" />` }
const OverviewStub = { name: 'DmsRequestOverview', template: `<div data-testid="overview" />` }
const RequestNewStub = { name: 'RequestNewDms', template: `<div data-testid="request-new" />` }

const setup = (setupInput: Partial<SetupInput> = {}) => {
  const defaults: Required<SetupInput> = {
    proposal: {
      _id: 'P-Default',
      dataDelivery: undefined,
    } as IProposal,
  }

  const merged = merge({}, defaults, setupInput)

  const pinia = createTestingPinia({ createSpy: vi.fn })
  const proposalStore = useProposalStore(pinia)
  proposalStore.currentProposal = merged.proposal

  return render(ProjectDMSOverview, {
    global: {
      plugins: [pinia, ElementPlus],
      // Stub children so assertions focus on parent’s conditional rendering
      // DmsDeliveryInfoOverview renders for real, so its buttons can be checked.
      stubs: {
        MissingDataDeliverySetup: MissingStub,
        DmsRequestOverview: OverviewStub,
        RequestNewDms: RequestNewStub,
      },
    },
  })
}
