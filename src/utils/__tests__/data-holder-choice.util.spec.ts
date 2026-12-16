import { describe, expect, it } from 'vitest'
import {
  dataHolderChoiceOf,
  dataHolderChoiceText,
  dataHolderSummary,
  offersDataHolderChoice,
} from '@/utils/data-holder-choice.util'

const t = (key: string, values?: Record<string, unknown>) => key + (values ? JSON.stringify(values) : '')
const holder = (id: string, en: string) => ({ _id: id, name: { en } })
const two = [holder('h1', 'Leipzig'), holder('h2', 'Munich')]

describe('data-holder choice (FDPG-26)', () => {
  it('names one or two data holders, and shows three or more as "Several data holders (n)"', () => {
    expect(dataHolderSummary([holder('h1', 'Leipzig')], 'en', t)).toBe('Leipzig')
    expect(dataHolderSummary(two, 'en', t)).toBe('Leipzig, Munich')
    expect(dataHolderSummary([...two, holder('h3', 'Jena')], 'en', t)).toBe('proposal.severalDataHolders{"n":3}')
  })

  it('offers the choice only for more than one data holder', () => {
    expect(offersDataHolderChoice(undefined)).toBe(false)
    expect(offersDataHolderChoice([holder('h1', 'Leipzig')])).toBe(false)
    expect(offersDataHolderChoice(two)).toBe(true)
  })

  it('reads no chosen data holders as "All data holders", where there is a choice', () => {
    expect(dataHolderChoiceOf(undefined, two)).toEqual({ all: true, names: [] })
    expect(dataHolderChoiceOf([], two)).toEqual({ all: true, names: [] })
    expect(dataHolderChoiceOf(undefined, [holder('h1', 'Leipzig')])).toBeUndefined()
  })

  it('names the chosen data holders, an unknown one by its id', () => {
    expect(dataHolderChoiceOf(['h2', 'gone'], two)).toEqual({
      all: false,
      names: [{ en: 'Munich' }, { de: 'gone', en: 'gone' }],
    })
  })

  it('writes the choice as text', () => {
    expect(dataHolderChoiceText({ all: true, names: [] }, 'en', t)).toBe('proposal.dataSourceSearch_allDataHolders')
    expect(dataHolderChoiceText({ all: false, names: [{ en: 'Munich', de: 'München' }] }, 'de', t)).toBe('München')
  })
})
