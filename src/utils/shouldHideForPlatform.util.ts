import { PlatformIdentifier } from '@/types/platform-identifier.enum'

export const shouldHideForPlatform = (
  assignedDataSources: PlatformIdentifier[],
  platform: PlatformIdentifier,
  selectedDataSources: PlatformIdentifier[],
): boolean => {
  return !((assignedDataSources || []).includes(platform) || (selectedDataSources || []).includes(platform))
}

/**
 * Legacy DIfE display (PHASE1-RULES decision 2): today's rule for the old DIfE sections, except that an application to
 * a configured data source never shows them. The configured DIfE shares the key `DIFE` with the retired built-in DIfE,
 * and an account that holds `DIFE` must not see the old sections on it (FDPG-26).
 */
export const shouldHideLegacyDife = (
  assignedDataSources: PlatformIdentifier[],
  selectedDataSources: PlatformIdentifier[],
  isConfiguredApplication: boolean,
): boolean =>
  isConfiguredApplication ||
  shouldHideForPlatform(assignedDataSources, PlatformIdentifier.LegacyDife, selectedDataSources)
