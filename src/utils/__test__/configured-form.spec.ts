import { describe, expect, it } from 'vitest'
import { FormElementType, type IFormElement } from '@/types/form-definition.types'
import {
  basicFieldNameKey,
  chosenOptionIds,
  isSpecifyChosen,
  questionsOfPage,
  specifyKey,
  textLimitOf,
} from '@/utils/configured-form'

const element = (overrides: Partial<IFormElement> = {}): IFormElement => ({
  fieldId: 'f1',
  page: 4,
  order: 0,
  type: FormElementType.SingleChoice,
  label: { de: 'Frage', en: 'Question' },
  options: [
    { optionId: 'yes', label: { de: 'Ja', en: 'Yes' } },
    { optionId: 'other', label: { de: 'Andere', en: 'Other' }, specify: true },
  ],
  ...overrides,
})

describe('configured-form utils (FDPG-10)', () => {
  it('uses the stored limit, else the default of the type', () => {
    expect(textLimitOf(element({ type: FormElementType.LongText, maxLength: 6000 }))).toBe(6000)
    expect(textLimitOf(element({ type: FormElementType.LongText }))).toBe(10000)
    expect(textLimitOf(element({ type: FormElementType.ShortText }))).toBe(500)
    expect(textLimitOf(element({ type: FormElementType.Date }))).toBeUndefined()
  })

  it('reads the chosen options of single and multiple choice', () => {
    expect(chosenOptionIds(element(), 'yes')).toEqual(['yes'])
    expect(chosenOptionIds(element(), ['yes', 'other'])).toEqual(['yes', 'other'])
    expect(chosenOptionIds(element(), '')).toEqual([])
    expect(chosenOptionIds(element(), undefined)).toEqual([])
  })

  it('opens "please specify" only while its option is chosen', () => {
    expect(isSpecifyChosen(element(), 'other')).toBe(true)
    expect(isSpecifyChosen(element(), ['yes', 'other'])).toBe(true)
    expect(isSpecifyChosen(element(), 'yes')).toBe(false)
    expect(isSpecifyChosen(element({ options: [{ optionId: 'a', label: { en: 'A' } }] }), 'a')).toBe(false)
    expect(specifyKey('f1')).toBe('f1.specify')
  })

  it('lists the questions of one page in order, without retired ones', () => {
    const elements = [
      element({ fieldId: 'b', order: 1 }),
      element({ fieldId: 'other-page', page: 5 }),
      element({ fieldId: 'a', order: 0 }),
      element({ fieldId: 'gone', order: 2, retired: true }),
    ]
    expect(questionsOfPage(elements, 4).map((question) => question.fieldId)).toEqual(['a', 'b'])
  })

  it('names the three basic fields added later as researchers see them, the others by their D2 name (FDPG-7)', () => {
    expect(basicFieldNameKey('projectAbbreviation')).toBe('proposal.projectAbbreviation')
    expect(basicFieldNameKey('projectDuration')).toBe('proposal.projectDuration')
    expect(basicFieldNameKey('projectResponsible')).toBe('proposal.projectResponsible')
    expect(basicFieldNameKey('projectTitle')).toBe('admin.releases_basicField_projectTitle')
    expect(basicFieldNameKey('typeOfUse')).toBe('admin.releases_basicField_typeOfUse')
  })
})
