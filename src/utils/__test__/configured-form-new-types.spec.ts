import { describe, expect, it } from 'vitest'
import { FormElementType, type IFormElement, ShortTextFormat } from '@/types/form-definition.types'
import {
  answerProblemOf,
  dateRangeOf,
  fitsFormat,
  groupOf,
  isAnswerable,
  isEmptyAnswer,
  missingAnswersOfPage,
  questionsOfPage,
} from '@/utils/configured-form'
import { answerText } from '@/utils/configured-summary.util'

const element = (fieldId: string, type: FormElementType, overrides: Partial<IFormElement> = {}): IFormElement => ({
  fieldId,
  page: 4,
  order: 0,
  type,
  label: { de: fieldId, en: fieldId },
  ...overrides,
})

describe('configured-form: the FDPG-10 types', () => {
  it('does not take an answer for a group or a formatted text', () => {
    expect(isAnswerable(element('g', FormElementType.Group))).toBe(false)
    expect(isAnswerable(element('f', FormElementType.FormattedText))).toBe(false)
    expect(isAnswerable(element('l', FormElementType.SuggestList))).toBe(true)
    expect(isAnswerable(element('r', FormElementType.DateRange))).toBe(true)
  })

  describe('groups', () => {
    const group = element('g', FormElementType.Group, { order: 2 })

    it('puts the questions of a group right after it, in their own order', () => {
      const elements = [
        element('first-member', FormElementType.ShortText, { order: 0, groupId: 'g' }),
        element('outside', FormElementType.ShortText, { order: 1 }),
        group,
        element('after', FormElementType.ShortText, { order: 3 }),
        element('second-member', FormElementType.ShortText, { order: 4, groupId: 'g' }),
      ]
      expect(questionsOfPage(elements, 4).map((item) => item.fieldId)).toEqual([
        'outside',
        'g',
        'first-member',
        'second-member',
        'after',
      ])
    })

    it('shows a question outside any group when its group is retired, on another page or not a group', () => {
      const member = element('m', FormElementType.ShortText, { order: 3, groupId: 'g' })
      expect(groupOf(member, [{ ...group, retired: true }, member])).toBeUndefined()
      expect(groupOf(member, [{ ...group, page: 5 }, member])).toBeUndefined()
      expect(groupOf(member, [element('g', FormElementType.Heading), member])).toBeUndefined()
      expect(groupOf(member, [group, member])).toBe(group)
      expect(questionsOfPage([{ ...group, retired: true }, member], 4).map((item) => item.fieldId)).toEqual(['m'])
    })
  })

  describe('answers', () => {
    it('treats a date range with neither date as no answer', () => {
      expect(isEmptyAnswer({ from: '', to: '' })).toBe(true)
      expect(isEmptyAnswer({})).toBe(true)
      expect(isEmptyAnswer({ from: '2027-01-01' })).toBe(false)
      expect(dateRangeOf({ from: '2027-01-01', to: 3 })).toEqual({ from: '2027-01-01', to: '' })
      expect(dateRangeOf('2027')).toEqual({ from: '', to: '' })
    })

    it('says what keeps a question from being handed in', () => {
      const range = element('r', FormElementType.DateRange)
      const mail = element('m', FormElementType.ShortText, { format: ShortTextFormat.Email })
      const list = element('l', FormElementType.SuggestList, { required: true })
      expect(answerProblemOf(range, {})).toBeUndefined()
      expect(answerProblemOf({ ...range, required: true }, {})).toBe('ANSWER_REQUIRED')
      expect(answerProblemOf(range, { r: { from: '2027-01-01' } })).toBe('ANSWER_REQUIRED')
      expect(answerProblemOf(range, { r: { from: '2027-02-01', to: '2027-01-01' } })).toBe('ANSWER_RANGE_ORDER')
      expect(answerProblemOf(range, { r: { from: '2027-01-01', to: '2027-01-01' } })).toBeUndefined()
      expect(answerProblemOf(mail, { m: 'anna@' })).toBe('ANSWER_INVALID_FORMAT')
      expect(answerProblemOf(mail, { m: 'anna@rki.de' })).toBeUndefined()
      expect(answerProblemOf(list, { l: [] })).toBe('ANSWER_REQUIRED')
      expect(answerProblemOf(list, { l: ['Diabetes'] })).toBeUndefined()
    })

    it('counts those questions as missing on the page, and never a group', () => {
      const elements = [
        element('g', FormElementType.Group, { required: true }),
        element('r', FormElementType.DateRange, { groupId: 'g' }),
        element('n', FormElementType.ShortText, { format: ShortTextFormat.Number }),
      ]
      expect(
        missingAnswersOfPage(elements, 4, { r: { to: '2027-01-01' }, n: '12 mg' }).map((item) => item.fieldId),
      ).toEqual(['r', 'n'])
      expect(missingAnswersOfPage(elements, 4, { r: { from: '2027-01-01', to: '2027-01-02' }, n: '12,5' })).toEqual([])
    })

    it.each([
      [ShortTextFormat.Email, 'a@b.de', true],
      [ShortTextFormat.Email, 'a@b', false],
      [ShortTextFormat.Number, '-3,5', true],
      [ShortTextFormat.Number, '3 kg', false],
      [ShortTextFormat.Url, 'https://www.rki.de/x', true],
      [ShortTextFormat.Url, 'www.rki.de', false],
      [undefined, 'anything', true],
    ])('checks the format %s of "%s" the same way as the API: %s', (format, value, fits) => {
      expect(fitsFormat(format as ShortTextFormat | undefined, value as string)).toBe(fits)
    })
  })

  describe('answerText for the summary', () => {
    it("shows a date range in the reader's format and the entries of a list with suggestions", () => {
      const range = element('r', FormElementType.DateRange)
      const list = element('l', FormElementType.SuggestList)
      expect(answerText(range, { r: { from: '2027-01-02', to: '2027-03-04' } }, 'de')).toBe('02.01.2027 - 04.03.2027')
      expect(answerText(range, { r: { from: '2027-01-02' } }, 'de')).toBe('02.01.2027 - …')
      expect(answerText(range, {}, 'de')).toBe('')
      expect(answerText(list, { l: ['Diabetes', 'own entry'] }, 'en')).toBe('Diabetes, own entry')
      expect(answerText(list, { l: 'not a list' }, 'en')).toBe('')
    })
  })
})
