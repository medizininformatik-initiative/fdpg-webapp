import { useAuthStore } from '@/stores/auth/auth.store'
import { transformKeycloakAttributesToDataSource, userHasPermission } from '../user.util'
import { PlatformIdentifier } from '@/types/platform-identifier.enum'
import { Role } from '@/types/oidc.types'

vi.mock('@/stores/auth/auth.store', () => ({
  useAuthStore: vi.fn().mockReturnValue({
    roles: [],
  }),
}))
describe('UserUtil', () => {
  const mockedAuthStore = vi.mocked(useAuthStore())

  it('should check if user has permission', () => {
    mockedAuthStore.singleKnownRole = Role.FdpgMember

    const permittedRolesSuccess = [Role.FdpgMember]
    const permittedRolesFail = [Role.Researcher]

    expect(userHasPermission(permittedRolesSuccess)).toBeTruthy()
    expect(userHasPermission(permittedRolesFail)).toBeFalsy()
  })

  it('maps the stored values, so DIFE stays the retired built-in DIfE after the rename (FDPG-26)', () => {
    expect(transformKeycloakAttributesToDataSource(' dife; MII;GEMTEX;', Role.DataSourceMember)).toEqual([
      PlatformIdentifier.LegacyDife,
      PlatformIdentifier.Mii,
    ])
    expect(transformKeycloakAttributesToDataSource('LegacyDife', Role.DataSourceMember)).toEqual([])
  })
})
