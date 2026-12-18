import type { IVersion } from '@/types/version.interface'

/**
 * Application version numbers around the hand-in (FDPG-6, TMF comment 247). The API sets them
 * (`hand-in-version.util.ts` in fdpg-api); these functions only show them.
 *
 * - An application to a configured data source gets 0.1 at its first hand-in; a later hand-in raises the minor number.
 * - MII and old DIfE applications keep today's numbering: 1, 2, 3 at each hand-in, shown as the major number.
 */

/** A handed-in version as page 9 and the PDF show it: "0.1" in the new numbering, else the major number as today. */
export const handedInVersionLabel = (version: IVersion | undefined): string => {
  const mayor = version?.mayor ?? 0
  return mayor === 0 ? `0.${version?.minor ?? 0}` : String(mayor)
}

/**
 * The version the next hand-in creates. The save of the hand-in raises the minor number by one, so a later hand-in of
 * a configured application shows that number.
 */
export const nextHandInVersionLabel = (
  version: IVersion | undefined,
  isHandedInBefore: boolean,
  isConfigured: boolean,
): string => {
  const mayor = version?.mayor ?? 0
  if (isConfigured && mayor === 0) {
    return isHandedInBefore ? `0.${(version?.minor ?? 0) + 1}` : '0.1'
  }
  return String(mayor + 1)
}
