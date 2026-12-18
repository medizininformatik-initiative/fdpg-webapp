/**
 * The Quill formats the API keeps in formatted text (`clean-formatted-text.ts` in fdpg-api): headings, bold, italic,
 * underline, links and lists. Passed to `FdpgTextEditor` as `formats`, it makes the editor drop anything else, a
 * pasted picture included, at once, instead of showing it until the API drops it on save (FDPG-6, FDPG-28).
 */
export const TEXT_EDITOR_FORMATS: readonly string[] = Object.freeze([
  'header',
  'bold',
  'italic',
  'underline',
  'link',
  'list',
])
