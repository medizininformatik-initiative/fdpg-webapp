import { userProjectSection } from '@/constants/print-structure/user-project-section'
import { projectResponsibilitySection } from '@/constants/print-structure/project-responsibility-section'
import { applicantSection } from '@/constants/print-structure/applicant-section'
import type { IConfiguredPrintPart } from '@/types/configured-print-part.types'
import { FormElementType, type IFormElement } from '@/types/form-definition.types'
import {
  answerText,
  hiddenBasicFieldKeys,
  withoutHiddenBasicFields,
  withoutHiddenTerms,
} from '@/utils/configured-summary.util'

const part = (basicFields: { key: string; enabled: boolean }[], withForm = true): IConfiguredPrintPart => ({
  key: 'GEMTEX',
  formVersion: 1,
  form: withForm
    ? { basicFields: basicFields.map((row) => ({ ...row, required: false })), elements: [], variables: {} }
    : undefined,
})

describe('configured-summary.util (review finding B4)', () => {
  describe('hiddenBasicFieldKeys', () => {
    it('hides nothing for an application without configured parts (MII, DIfE)', () => {
      expect(hiddenBasicFieldKeys([])).toEqual(new Set())
      expect(hiddenBasicFieldKeys(undefined)).toEqual(new Set())
    })

    it('hides the fields the data source switched off, and keeps the ones it asks or has no row for', () => {
      const hidden = hiddenBasicFieldKeys([
        part([
          { key: 'projectAbbreviation', enabled: false },
          { key: 'projectDuration', enabled: false },
          { key: 'keywords', enabled: true },
        ]),
      ])
      expect([...hidden].sort()).toEqual(['projectAbbreviation', 'projectDuration'])
    })

    it('hides a field only when every part switches it off', () => {
      const hidden = hiddenBasicFieldKeys([
        part([
          { key: 'projectAbbreviation', enabled: false },
          { key: 'keywords', enabled: false },
        ]),
        part([{ key: 'projectAbbreviation', enabled: false }]),
      ])
      expect([...hidden]).toEqual(['projectAbbreviation'])
    })

    it('hides nothing when a part has no form, so nothing an applicant answered is lost', () => {
      expect(hiddenBasicFieldKeys([part([{ key: 'keywords', enabled: false }]), part([], false)])).toEqual(new Set())
    })
  })

  describe('withoutHiddenTerms', () => {
    const card = {
      terms: [
        { label: 'a', definitions: [[{ key: 'projectDuration' }]] },
        { label: 'b', definitions: [[{ key: 'keywords' }]] },
        { label: 'c' },
      ],
    }

    it('drops the terms of hidden fields', () => {
      expect(withoutHiddenTerms(card, new Set(['projectDuration'])).terms.map((term: any) => term.label)).toEqual([
        'b',
        'c',
      ])
    })

    it('returns the same card when nothing is hidden or it has no terms', () => {
      expect(withoutHiddenTerms(card, new Set())).toBe(card)
      const noTerms = { key: 'x' } as { key: string; terms?: unknown[] }
      expect(withoutHiddenTerms(noTerms, new Set(['keywords']))).toBe(noTerms)
    })
  })

  describe('withoutHiddenBasicFields', () => {
    const sections = () => [
      applicantSection({}),
      projectResponsibilitySection({}),
      userProjectSection([], {}, [], true),
    ]

    it('returns the same sections when nothing is hidden', () => {
      const original = sections()
      expect(withoutHiddenBasicFields(original, new Set())).toBe(original)
    })

    it('hides "Project responsible" as a whole when it is switched off', () => {
      const result = withoutHiddenBasicFields(sections(), new Set(['projectResponsible']))
      expect(result.find((section) => section.key === 'projectResponsible')?.shouldHide).toBe(true)
      expect(result.find((section) => section.key === 'applicant')?.shouldHide).toBeFalsy()
    })

    it('drops the switched-off rows of "General project information" only', () => {
      const result = withoutHiddenBasicFields(sections(), new Set(['projectDuration', 'keywords']))
      const userProject = result.find((section) => section.key === 'userProject') as any
      const general = userProject.mapping.find((card: any) => card.key === 'generalProjectInformation')
      const keys = general.terms.map((term: any) => term.definitions[0][0].key)
      expect(keys).toEqual(['projectTitle', 'desiredStartTime', 'projectFunding', 'fundingReferenceNumber'])
      const original = (sections()[2] as any).mapping
      expect(userProject.mapping.filter((card: any) => card.key !== 'generalProjectInformation')).toEqual(
        original.filter((card: any) => card.key !== 'generalProjectInformation'),
      )
    })
  })

  describe('answerText', () => {
    const choice = (type: FormElementType): IFormElement =>
      ({
        fieldId: 'q',
        type,
        page: 4,
        order: 0,
        label: { en: 'Q' },
        options: [
          { optionId: 'a', label: { en: 'Alpha', de: 'Alpha DE' } },
          { optionId: 'b', label: { en: 'Beta' } },
          { optionId: 'o', label: { en: 'Other' }, specify: true },
        ],
      }) as IFormElement

    it('gives the labels of the chosen options in the reader language, in option order', () => {
      expect(answerText(choice(FormElementType.MultipleChoice), { q: ['b', 'a'] }, 'de-DE')).toBe('Alpha DE, Beta')
      expect(answerText(choice(FormElementType.SingleChoice), { q: 'a' }, 'en-US')).toBe('Alpha')
      expect(answerText(choice(FormElementType.Dropdown), { q: 'b' }, 'en-US')).toBe('Beta')
    })

    it('adds the "please specify" text to its option, and leaves it off when blank', () => {
      expect(answerText(choice(FormElementType.SingleChoice), { q: 'o', 'q.specify': ' My own ' }, 'en-US')).toBe(
        'Other: My own',
      )
      expect(answerText(choice(FormElementType.SingleChoice), { q: 'o', 'q.specify': '  ' }, 'en-US')).toBe('Other')
    })

    it('is empty when nothing is chosen', () => {
      expect(answerText(choice(FormElementType.MultipleChoice), {}, 'en-US')).toBe('')
    })

    it('formats a date for the reader, and is empty without one', () => {
      const date = { fieldId: 'd', type: FormElementType.Date } as IFormElement
      expect(answerText(date, { d: '2026-12-18' }, 'de-DE')).toBe('18.12.2026')
      expect(answerText(date, {}, 'de-DE')).toBe('')
      // As the form shows it, whatever the screen language (18 December 2026: "02/01/2027").
      expect(answerText(date, { d: '2027-02-01' }, 'en-US')).toBe('01.02.2027')
      const range = { fieldId: 'r', type: FormElementType.DateRange } as IFormElement
      expect(answerText(range, { r: { from: '2027-02-01', to: '2027-03-31' } }, 'en-US')).toBe(
        '01.02.2027 - 31.03.2027',
      )
    })

    it('gives text answers as typed and ignores values of the wrong kind', () => {
      const text = { fieldId: 't', type: FormElementType.LongText } as IFormElement
      expect(answerText(text, { t: 'Line 1\nLine 2' }, 'en-US')).toBe('Line 1\nLine 2')
      expect(answerText(text, { t: 42 }, 'en-US')).toBe('')
    })
  })
})
