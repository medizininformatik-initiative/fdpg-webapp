/** One tab of `ConfiguredPartTabs.vue`: a configured data source's part (PHASE1-RULES decision 9). */
export interface IConfiguredPartTab {
  /** The data source's key. */
  key: string
  /** The data source's short name, shown on the tab and nowhere else in the part. */
  name: string
  /** Missing answers; a number above 0 shows "n fields missing". Leave out where nothing is checked. */
  missing?: number
  /** Shows "Complete" when nothing is missing. Leave out where nothing is checked. */
  complete?: boolean
}
