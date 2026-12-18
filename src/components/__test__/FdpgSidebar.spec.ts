import FdpgSidebar from '../FdpgSidebar.vue'
import FdpgSidebarItemRoute from '../FdpgSidebarItemRoute.vue'
import { Role } from '@/types/oidc.types'
import { RouteName } from '@/types/route-name.enum'
import { createTestingPinia } from '@pinia/testing'
import { mount, type VueWrapper } from '@vue/test-utils'
import { beforeEach, describe, expect, it } from 'vitest'

describe('FdpgSidebar.vue', () => {
  let wrapper: VueWrapper
  beforeEach(() => {
    wrapper = mount(FdpgSidebar, {
      props: {},
      global: {
        plugins: [createTestingPinia()],
        stubs: [],
      },
    })
  })

  it('renders', () => {
    expect(wrapper).toBeTruthy()
  })

  const menuTargets = (role: Role) =>
    mount(FdpgSidebar, {
      global: {
        plugins: [createTestingPinia({ initialState: { auth: { singleKnownRole: role, assignedDataSources: [] } } })],
        stubs: { FdpgSidebarItemRoute: true },
      },
    })
      .findAllComponents(FdpgSidebarItemRoute)
      .map((item) => item.props('menu').to)

  it('leads a DataSourceAdmin to the preview of the form, last in the menu (FDPG-17)', () => {
    expect(menuTargets(Role.DataSourceAdmin)).toEqual([
      RouteName.DataSourceAdminHome,
      RouteName.DataSourceAdminForm,
      RouteName.DataSourceAdminVariables,
      // FDPG-57: the page "Data holders".
      RouteName.DataSourceAdminHolders,
      RouteName.DataSourceAdminPreview,
    ])
  })

  it('leads the FDPG office to the preview, last in the menu (FDPG-17)', () => {
    expect(menuTargets(Role.FdpgMember).at(-1)).toBe(RouteName.DataSourceAdminPreview)
  })

  it.each([Role.Admin, Role.DataSourceMember, Role.Researcher])('shows %s no preview entry', (role) => {
    const targets = menuTargets(role)
    expect(targets.length).toBeGreaterThan(0)
    expect(targets).not.toContain(RouteName.DataSourceAdminPreview)
  })
})
