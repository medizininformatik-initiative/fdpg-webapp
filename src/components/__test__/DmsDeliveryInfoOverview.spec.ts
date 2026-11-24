import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/vue'
import ElementPlus from 'element-plus'
import { createTestingPinia } from '@pinia/testing'
import DmsDeliveryInfoOverview from '@/components/DataDelivery/DmsDeliveryInfoOverview.vue'
import { useMockLocationStore } from '@/stores/locations/__mocks__/location.store'
import {
  DeliveryAcceptance,
  DeliveryInfoStatus,
  SubDeliveryStatus,
  type IDataDelivery,
  type IDeliveryInfo,
} from '@/types/proposal.types'

vi.mock('@/stores/locations/location.store', () => ({
  useLocationStore: vi.fn().mockImplementation(() => useMockLocationStore),
}))

// Keeps the parameters in the text, so that the counts can be checked.
vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({
    t: (key: string, params?: Record<string, unknown>) => (params ? `${key} ${JSON.stringify(params)}` : key),
    locale: { value: 'de-DE' },
  })),
}))

const BUTTON_TEXTS = [
  'dataDelivery.extendDelivery',
  'dataDelivery.cancelDelivery',
  'dataDelivery.forwardDelivery',
  'dataDelivery.copyToClipboard',
  'dataDelivery.resultsFetched',
  'dataDelivery.rateDelivery',
  'dataDelivery.newDmsRequestAfterDelivery',
  'dataDelivery.manualEntry',
  'dataDelivery.createFurtherDataDelivery',
]

const buildDeliveryInfo = (overrides: Partial<IDeliveryInfo> = {}): IDeliveryInfo => ({
  _id: 'D-1',
  name: 'Delivery 1',
  deliveryDate: new Date('2026-12-01T00:00:00.000Z'),
  status: DeliveryInfoStatus.RESULTS_AVAILABLE,
  manualEntry: false,
  dms: 'UKHD',
  lastSynced: new Date('2026-11-20T00:00:00.000Z'),
  forwardedOnDate: new Date('2026-11-01T00:00:00.000Z'),
  subDeliveries: [{ _id: 'S-1', location: 'UKT', status: SubDeliveryStatus.DELIVERED }],
  ...overrides,
})

const buildDataDelivery = (deliveryInfo: IDeliveryInfo): IDataDelivery => ({
  dataManagementSite: 'UKHD',
  acceptance: DeliveryAcceptance.ACCEPTED,
  deliveryInfos: [deliveryInfo],
  createdAt: '2026-10-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
})

const setup = (deliveryInfo: IDeliveryInfo, props: Record<string, boolean> = {}) =>
  render(DmsDeliveryInfoOverview, {
    props: { dataDelivery: buildDataDelivery(deliveryInfo), ...props },
    global: {
      plugins: [createTestingPinia({ createSpy: vi.fn }), ElementPlus],
    },
  })

describe('DmsDeliveryInfoOverview.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('the count line', () => {
    it('shows the delivered and the total count', () => {
      setup(buildDeliveryInfo({ deliveredLocationCount: 3, locationCount: 8 }), { showDeliveredCount: true })

      expect(screen.getByTestId('delivered-count')).toHaveTextContent(
        'dataDelivery.deliveredLocationsCount {"delivered":3,"total":8}',
      )
    })

    it('shows 0 delivered when the delivered count is missing', () => {
      setup(buildDeliveryInfo({ locationCount: 1 }), { showDeliveredCount: true })

      expect(screen.getByTestId('delivered-count')).toHaveTextContent(
        'dataDelivery.deliveredLocationsCount {"delivered":0,"total":1}',
      )
    })

    it('shows no line without a total count', () => {
      setup(buildDeliveryInfo({ deliveredLocationCount: 3 }), { showDeliveredCount: true })

      expect(screen.queryByTestId('delivered-count')).not.toBeInTheDocument()
    })

    it('shows no line by default, even with both counts', () => {
      setup(buildDeliveryInfo({ deliveredLocationCount: 3, locationCount: 8 }))

      expect(screen.queryByTestId('delivered-count')).not.toBeInTheDocument()
    })
  })

  it('shows no button and no link for a DIZ-shaped delivery without permissions', () => {
    const { container } = setup(buildDeliveryInfo({ deliveredLocationCount: 1, locationCount: 3 }), {
      showDeliveredCount: true,
      canInitiateDms: false,
      canManualInitiate: false,
      canInitiateDsfDelivery: false,
      canRateDelivery: false,
      canFetchResults: false,
    })

    BUTTON_TEXTS.forEach((text) => expect(screen.queryByText(text), text).not.toBeInTheDocument())
    expect(container.querySelector('a')).toBeNull()
  })
})
