import { describe, expect, it } from 'vitest'
import { matchesSearchWords, searchWords } from '@/utils/data-source-search.util'

describe('the search of page 1 (FDPG-27)', () => {
  it('splits plain text at white space and ignores case', () => {
    expect(searchWords('  Routine\tCARE \n')).toEqual(['routine', 'care'])
    expect(searchWords('   ')).toEqual([])
    expect(searchWords(undefined)).toEqual([])
  })

  it('needs every word, in any of the texts', () => {
    const texts = ['MII', 'Data from routine care', undefined, 'Medizininformatik-Initiative']
    expect(matchesSearchWords(texts, [])).toBe(true)
    expect(matchesSearchWords(texts, ['routine', 'mii'])).toBe(true)
    expect(matchesSearchWords(texts, ['medizininformatik'])).toBe(true)
    expect(matchesSearchWords(texts, ['routine', 'zebrafish'])).toBe(false)
  })

  it('ignores case for umlauts and treats ß as ss, in both directions', () => {
    const texts = ['Daten aus der Versorgung aus (Universitäts)kliniken', 'Ärzte in der Hauptstraße']
    expect(matchesSearchWords(texts, searchWords('UNIVERSITÄTS'))).toBe(true)
    expect(matchesSearchWords(texts, searchWords('ärzte'))).toBe(true)
    expect(matchesSearchWords(texts, searchWords('A\u0308RZTE'))).toBe(true)
    expect(matchesSearchWords(texts, searchWords('HAUPTSTRASSE'))).toBe(true)
    expect(matchesSearchWords(texts, searchWords('hauptstrasse'))).toBe(true)
    expect(matchesSearchWords(['STRASSENBAHN'], searchWords('straßenbahn'))).toBe(true)
    expect(matchesSearchWords(texts, searchWords('STRAẞE'))).toBe(true)
  })

  it('treats special characters and regular-expression syntax as plain text', () => {
    const texts = ['Data from routine care (University) clinica| MII']
    for (const input of ['.*', '^', '$', '[a-z]+', '\\d', '?', '+', '{1}', '$where']) {
      expect(matchesSearchWords(texts, searchWords(input))).toBe(false)
    }
    expect(matchesSearchWords(texts, searchWords('(university) clinica|'))).toBe(true)
  })
})
