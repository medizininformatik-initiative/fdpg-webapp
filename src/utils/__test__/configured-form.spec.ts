import { describe, expect, it } from 'vitest'
import { FormElementType, type IFormElement } from '@/types/form-definition.types'
import {
  BASIC_FIELD_LABEL_KEYS,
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

  it('names every basic field as researchers see it, as the preview does (FDPG-7, review N5)', () => {
    expect(basicFieldNameKey('projectAbbreviation')).toBe('proposal.projectAbbreviation')
    expect(basicFieldNameKey('projectDuration')).toBe('proposal.projectDuration')
    expect(basicFieldNameKey('projectResponsible')).toBe('proposal.projectResponsible')
    expect(basicFieldNameKey('projectTitle')).toBe('proposal.projectTitle')
    expect(basicFieldNameKey('projectFunding')).toBe('proposal.projectFunding')
    expect(basicFieldNameKey('typeOfUse')).toBe('proposal.typeOfUse')
    // The names researchers see on page 7 (Maria, 17 December 2026).
    expect(basicFieldNameKey('institution')).toBe('proposal.detailsOfTheInstitutionFacility')
    expect(basicFieldNameKey('projectUser')).toBe('proposal.projectUser')
    for (const key of Object.keys(BASIC_FIELD_LABEL_KEYS)) {
      expect(basicFieldNameKey(key)).toBe(BASIC_FIELD_LABEL_KEYS[key])
    }
    expect(basicFieldNameKey('unknownField')).toBe('unknownField')
  })
})
