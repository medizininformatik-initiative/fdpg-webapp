import type { Role } from '@/types/oidc.types'
import { RouteName } from '@/types/route-name.enum'
import { isDataSourceAdminSelected, userHasPermission } from '@/utils/user.util'
import type { Router } from 'vue-router'

/**
 * Role Guard
 * Usage: Add the required roles to the routes meta.roles
 * A DataSourceAdmin has no application dashboard: the dashboard route leads to "My data source".
 */
export const addRoleGuard = (router: Router) => {
  router.beforeEach((to, _from, next) => {
    if (to.name === RouteName.Dashboard && isDataSourceAdminSelected()) {
      next({ name: RouteName.DataSourceAdminHome })
      return
    }
    const permittedRoles = (to.meta.roles as Role[]) || undefined
    if (userHasPermission(permittedRoles)) {
      next()
    } else {
      next({ name: RouteName.NoPermission })
    }
  })
}
