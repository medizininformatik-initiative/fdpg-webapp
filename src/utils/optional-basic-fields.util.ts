import type { IProjectResponsible } from '@/types/proposal.types'
import type { DeepPartial } from '@/types/deep-partial.type'

const hasText = (value: unknown): boolean => typeof value === 'string' && value.trim() !== ''

const RESEARCHER_TEXTS = ['title', 'firstName', 'lastName', 'affiliation', 'email'] as const
/** The country is left out: it starts as Germany before the researcher types anything. */
const INSTITUTE_TEXTS = ['miiLocation', 'name', 'streetAddress', 'houseNumber', 'postalCode', 'city', 'email'] as const

/** The form-item props of the responsible person's fields, to clear their marks when the block is empty again. */
export const RESPONSIBLE_FIELD_PROPS = [
  ...RESEARCHER_TEXTS.map((key) => `projectResponsible.researcher.${key}`),
  ...INSTITUTE_TEXTS.map((key) => `projectResponsible.institute.${key}`),
  'projectResponsible.institute.country',
  'projectResponsible.participantCategory.category',
]

/**
 * Whether the researcher answered the "project responsible" block (FDPG-7): ticked that the applicant is responsible,
 * or typed in a person or an institution. The category is left out: the page fills it in when it opens. The API
 * decides the same way (`fdpg-api/src/modules/proposal/utils/optional-basic-fields.util.ts`), so a responsible person
 * in an application to a configured data source is complete or absent.
 */
export const hasResponsibleAnswer = (responsible?: DeepPartial<IProjectResponsible> | null): boolean => {
  if (!responsible) {
    return false
  }
  if (responsible.projectResponsibility?.applicantIsProjectResponsible === true) {
    return true
  }
  const researcher = (responsible.researcher ?? {}) as Record<string, unknown>
  const institute = (responsible.institute ?? {}) as Record<string, unknown>
  return RESEARCHER_TEXTS.some((key) => hasText(researcher[key])) || INSTITUTE_TEXTS.some((key) => hasText(institute[key]))
}
