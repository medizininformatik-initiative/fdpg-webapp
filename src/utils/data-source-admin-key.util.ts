/** Where `/ds` remembers the data source a DataSourceAdmin works on, for the other `/ds` pages. */
export const SELECTED_DATA_SOURCE_STORAGE = 'dataSourceAdminKey'

/** The data source chosen on `/ds` when the account still holds its key, else the account's first key. */
export const pickDataSourceKey = (keys: string[]): string | undefined => {
  const remembered = localStorage.getItem(SELECTED_DATA_SOURCE_STORAGE)
  return remembered && keys.includes(remembered) ? remembered : keys[0]
}
