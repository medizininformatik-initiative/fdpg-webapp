import type { ILocalizedText } from '@/types/data-source-config.types'

/**
 * The text in the given language. A missing language takes the other's text (F1: names in German and English).
 * Returns an empty string when neither is set.
 */
export const localizedText = (text: ILocalizedText | undefined, locale: string): string => {
  if (!text) {
    return ''
  }
  const preferred = locale?.toLowerCase().startsWith('de') ? text.de : text.en
  const other = locale?.toLowerCase().startsWith('de') ? text.en : text.de
  return preferred?.trim() || other?.trim() || ''
}
