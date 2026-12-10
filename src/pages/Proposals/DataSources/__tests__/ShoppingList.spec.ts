import { createTestingPinia } from '@pinia/testing'
import { mount, type VueWrapper } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ShoppingList from '../ShoppingList.vue'
import { useLayoutStore } from '@/stores/layout.store'
import { CreatPrposalSteps } from '@/types/create-proposal-steps.enum'
import type { MockedObject } from 'vitest'
import type { IDataSource } from '@/types/proposal.types'
import { mockDataSources } from '@/mocks/data-sources'
import { ElButton } from 'element-plus'
import { PlatformIdentifier } from '@/types/platform-identifier.enum'

vi.mock('vue-i18n', () => ({
  useI18n: vi.fn().mockImplementation(() => ({
    t: vi.fn().mockImplementation((key: string) => key),
    locale: { value: 'en' },
  })),
}))

describe('ShoppingList.vue', () => {
  let wrapper: VueWrapper
  let layoutStore: MockedObject<ReturnType<typeof useLayoutStore>>

  beforeEach(() => {
    layoutStore = {
      isShoppingListOpen: true,
      toggleShoppingList: vi.fn(),
      goToStep: vi.fn(),
      nextStep: vi.fn(),
    } as any

    wrapper = mount(ShoppingList, {
      props: {
        modelValue: [PlatformIdentifier.LegacyDife],
      },
      global: {
        plugins: [
          createTestingPinia({
            createSpy: vi.fn,
            initialState: {
              layout: layoutStore,
              config: {
                dataSources: mockDataSources,
              },
            },
          }),
        ],
        stubs: {
          'el-collapse': true,
          'el-collapse-item': true,
          'el-button': ElButton,
          FdpgLabel: true,
        },
      },
    })
  })

  it('displays data sources when provided', () => {
    expect(wrapper.find('el-collapse-stub').exists()).toBe(true)
    expect(wrapper.find('.empty-state').exists()).toBe(false)
  })

  describe('with a configured data source (FDPG-26)', () => {
    const mountWithConfigured = () =>
      mount(ShoppingList, {
        props: {
          modelValue: [],
          configured: [{ key: 'DIFE', formVersion: 1 }],
        },
        global: {
          plugins: [
            createTestingPinia({
              createSpy: vi.fn,
              initialState: {
                layout: layoutStore,
                config: { dataSources: mockDataSources },
                OfferedDataSources: {
                  configuredByKey: { DIFE: { key: 'DIFE', shortName: 'DIfE', name: { en: 'EPIC-Potsdam' } } },
                },
              },
            }),
          ],
          stubs: { 'el-collapse': false, 'el-collapse-item': false, 'el-button': ElButton, FdpgLabel: false },
          mocks: { $t: (key: string) => key },
        },
      })

    it('lists it apart from the built-in data sources, by its own name', () => {
      const configuredWrapper = mountWithConfigured()

      const item = configuredWrapper.find('[data-testid="cart-configured-DIFE"]')
      expect(item.exists()).toBe(true)
      expect(item.text()).toContain('EPIC-Potsdam')
      expect(item.text()).not.toContain('proposal.dife_title')
    })

    it('lets the researcher go on and remove it', async () => {
      const configuredWrapper = mountWithConfigured()

      const next = configuredWrapper.findAll('button').find((button) => button.text() === 'proposal.nextStep')
      expect(next?.attributes('disabled')).toBeUndefined()

      await configuredWrapper.find('[data-testId="remove-configured-source"]').trigger('click')
      expect(configuredWrapper.emitted('update:configured')).toEqual([[[]]])
    })
  })
})
