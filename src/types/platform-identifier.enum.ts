export enum PlatformIdentifier {
  Mii = 'MII',
  /**
   * Legacy DIfE display (PHASE1-RULES decision 2): the retired built-in DIfE. Only old applications hold it, in
   * `selectedDataSources`; they open read-only. The configured DIfE is a configured data source with the key `DIFE`
   * in `configuredDataSources`, never this member.
   */
  LegacyDife = 'DIFE',
}
