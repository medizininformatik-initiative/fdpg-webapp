import DetailComponent from '../Proposals/Details/DetailComponent.vue'
import { createTestingPinia } from '@pinia/testing'
import { mount, type VueWrapper } from '@vue/test-utils'
import { useAuthStore } from '@/stores/auth/auth.store'
import type { MockedObject } from 'vitest'
import { Role } from '@/types/oidc.types'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The role's page is loaded on demand. The real pages import the router, which needs `window`; under load such an
// import could finish after this file's DOM is torn down and fail the run. Each page is a stand-in here.
vi.mock('@/components/Proposals/Details/ResearcherDetails.vue', () => ({ default: { template: '<div />' } }))
vi.mock('@/components/Proposals/Details/FdpgMemberDetails.vue', () => ({ default: { template: '<div />' } }))
vi.mock('@/components/Proposals/Details/DizMemberDetails.vue', () => ({ default: { template: '<div />' } }))
vi.mock('@/components/Proposals/Details/UacMemberDetails.vue', () => ({ default: { template: '<div />' } }))
vi.mock('@/components/Proposals/Details/DmsMemberDetails.vue', () => ({ default: { template: '<div />' } }))

describe('DetailComponent.vue', () => {
  let authStore: MockedObject<ReturnType<typeof useAuthStore>>
  let wrapper: VueWrapper
  beforeEach(() => {
    wrapper = mount(DetailComponent, {
      props: { modelValue: true },
      global: {
        plugins: [createTestingPinia()],
        stubs: [],
      },
    })
  })
  beforeEach(() => {
    authStore = vi.mocked(useAuthStore())
  })
  afterEach(() => {
    wrapper.unmount()
  })

  it('renders', () => {
    expect(wrapper).toBeTruthy()
  })

  describe.each([Role.DizMember, Role.FdpgMember, Role.Researcher, Role.UacMember])(
    'should load with %s role',
    (role: Role) => {
      beforeEach(() => {
        authStore.singleKnownRole = role
      })
      it('renders', () => {
        expect(wrapper).toBeTruthy()
      })
    },
  )
})
