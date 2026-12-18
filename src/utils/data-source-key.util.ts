import axios from 'axios'

/** Key of a configured data source: 2 to 12 capital letters, digits or "_", starting with a letter (as the API). */
export const DATA_SOURCE_KEY_REGEX = /^[A-Z][A-Z0-9_]{1,11}$/

/** The key of the built-in MII, which a configured data source can never use. */
export const RESERVED_DATA_SOURCE_KEYS: readonly string[] = ['MII']

/** The Health Study Hub record of MII: it never becomes a configured data source. */
export const MII_HUB_RECORD = 'nfdi4health-29863'

/** EPIC-Potsdam, the Hub record behind DIfE: creating its data source suggests the key `DIFE`. */
export const DIFE_HUB_RECORD = 'nfdi4health-9'

/** Upper-cases and trims a key typed by Admin. */
export const normalizeDataSourceKey = (raw: string | undefined): string => (raw ?? '').trim().toUpperCase()

/** The key suggested for a data source made from a Hub record: `DIFE` for EPIC-Potsdam, otherwise none. */
export const suggestedKeyFor = (hubExternalIdentifier: string | undefined): string =>
  hubExternalIdentifier === DIFE_HUB_RECORD ? 'DIFE' : ''

/** The HTTP status of a failed API call, if there was a response. */
export const httpStatus = (error: unknown): number | undefined =>
  axios.isAxiosError(error) ? error.response?.status : undefined
