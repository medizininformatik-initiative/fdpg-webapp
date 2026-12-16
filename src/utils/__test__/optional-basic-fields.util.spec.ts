import { describe, expect, it } from 'vitest'
import { hasResponsibleAnswer, RESPONSIBLE_FIELD_PROPS } from '@/utils/optional-basic-fields.util'

describe('optional-basic-fields.util (FDPG-7)', () => {
  describe('hasResponsibleAnswer', () => {
    it('finds no answer in a missing or untouched block', () => {
      expect(hasResponsibleAnswer(undefined)).toBe(false)
      expect(hasResponsibleAnswer(null)).toBe(false)
      expect(hasResponsibleAnswer({})).toBe(false)
      expect(
        hasResponsibleAnswer({
          projectResponsibility: { applicantIsProjectResponsible: false },
          researcher: { firstName: '  ', lastName: '' },
          institute: { name: '' },
        }),
      ).toBe(false)
    })

    it('ignores what the page fills in by itself: the country and the category', () => {
      expect(
        hasResponsibleAnswer({
          institute: { country: 'DE' },
          participantCategory: { category: 'RESEARCHER' },
        } as any),
      ).toBe(false)
    })

    it('counts the tick that the applicant is responsible', () => {
      expect(hasResponsibleAnswer({ projectResponsibility: { applicantIsProjectResponsible: true } })).toBe(true)
    })

    it.each(['title', 'firstName', 'lastName', 'affiliation', 'email'])('counts the researcher field %s', (key) => {
      expect(hasResponsibleAnswer({ researcher: { [key]: 'x' } } as any)).toBe(true)
    })

    it.each(['miiLocation', 'name', 'streetAddress', 'houseNumber', 'postalCode', 'city', 'email'])(
      'counts the institute field %s',
      (key) => {
        expect(hasResponsibleAnswer({ institute: { [key]: 'x' } } as any)).toBe(true)
      },
    )
  })

  it('lists the form-item props of every responsible field, country and category included', () => {
    expect(RESPONSIBLE_FIELD_PROPS).toContain('projectResponsible.researcher.firstName')
    expect(RESPONSIBLE_FIELD_PROPS).toContain('projectResponsible.institute.city')
    expect(RESPONSIBLE_FIELD_PROPS).toContain('projectResponsible.institute.country')
    expect(RESPONSIBLE_FIELD_PROPS).toContain('projectResponsible.participantCategory.category')
    expect(RESPONSIBLE_FIELD_PROPS).toHaveLength(14)
  })
})
