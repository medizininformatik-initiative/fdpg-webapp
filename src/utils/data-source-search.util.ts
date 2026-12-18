/**
 * The search of page 1 (FDPG-27). The API searches the configured data sources (`GET /offered-data-sources`); MII's
 * card is built into the web app, so the page matches it here by the same rule: plain text, case ignored, every
 * word must occur in one of the texts.
 */

/** What researchers may type into the search, at most; the API refuses a longer search. */
export const DATA_SOURCE_SEARCH_MAX_LENGTH = 200

/** Case ignored; "ß" counts as "ss", so "STRASSE" and "Strasse" find "Straße". */
const normalize = (text: string): string => text.normalize('NFKC').toLocaleLowerCase('de').replace(/ß/g, 'ss')

/** The words of a search: split at white space, case ignored. Never turned into a regular expression. */
export const searchWords = (search: string | undefined): string[] =>
  normalize(search ?? '')
    .split(/\s+/)
    .filter((word) => !!word)

/** True when every word occurs in one of the texts; true for no words. */
export const matchesSearchWords = (texts: (string | undefined)[], words: string[]): boolean => {
  if (!words.length) {
    return true
  }
  const normalized = texts.filter((text): text is string => !!text).map(normalize)
  return words.every((word) => normalized.some((text) => text.includes(word)))
}
