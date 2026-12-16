import type { IConfigRelease } from '@/types/config-release.types'

/** The requester as a person reads it: the name, or the user id on a request made before names were stored. */
export const requesterOf = (request: Pick<IConfigRelease, 'requestedBy' | 'requestedByName'>): string =>
  request.requestedByName || request.requestedBy

/** The deciding Admin, the same way. */
export const deciderOf = (request: Pick<IConfigRelease, 'decidedBy' | 'decidedByName'>): string =>
  request.decidedByName || request.decidedBy || ''
