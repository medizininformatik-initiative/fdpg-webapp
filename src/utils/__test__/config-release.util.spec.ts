import { deciderOf, requesterOf } from '@/utils/config-release.util'
import { describe, expect, it } from 'vitest'

describe('config-release.util', () => {
  it('names the requester, or gives the user id of a request made before names were stored', () => {
    expect(requesterOf({ requestedBy: 'dsadmin-gemtex', requestedByName: 'Dana Source' })).toBe('Dana Source')
    expect(requesterOf({ requestedBy: 'dsadmin-gemtex' })).toBe('dsadmin-gemtex')
  })

  it('names the deciding Admin the same way, and is empty for an open request', () => {
    expect(deciderOf({ decidedBy: 'admin-fdpg', decidedByName: 'Ada Admin' })).toBe('Ada Admin')
    expect(deciderOf({ decidedBy: 'admin-fdpg' })).toBe('admin-fdpg')
    expect(deciderOf({})).toBe('')
  })
})
