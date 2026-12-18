import { quietRules, requiredValidationFunc } from '.'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/stores/proposal/proposal.store', () => ({ useProposalStore: vi.fn() }))

const required = requiredValidationFunc('string')
const rules = {
  projectAbbreviation: [required],
  userProject: {
    generalProjectInformation: { projectTitle: [required], keywords: required },
  },
  status: null,
}

describe('quietRules (review finding S4, TMF row Z-3)', () => {
  it('takes the blur and change triggers from the fields it is told to keep quiet', () => {
    const quiet = quietRules(rules, (path) => path.startsWith('userProject'))

    expect(quiet.userProject.generalProjectInformation.projectTitle[0].trigger).toEqual([])
    expect((quiet.userProject.generalProjectInformation.keywords as typeof required).trigger).toEqual([])
    expect(quiet.projectAbbreviation[0].trigger).toEqual(['blur', 'change'])
  })

  it('keeps every other part of the rule, so "Next Step" still checks it', () => {
    const quiet = quietRules(rules, () => true)

    expect(quiet.projectAbbreviation[0]).toEqual({ ...required, trigger: [] })
    expect(quiet.status).toBeNull()
  })

  it('hands the dotted path of each field to the check', () => {
    const paths: string[] = []
    quietRules(rules, (path) => {
      paths.push(path)
      return false
    })

    expect(paths).toEqual([
      'projectAbbreviation',
      'userProject.generalProjectInformation.projectTitle',
      'userProject.generalProjectInformation.keywords',
    ])
  })

  it('changes nothing in the rules it was given', () => {
    quietRules(rules, () => true)

    expect(rules.projectAbbreviation[0].trigger).toEqual(['blur', 'change'])
  })

  it('returns the very rules when nothing is quiet', () => {
    const quiet = quietRules(rules, () => false)

    expect(quiet.projectAbbreviation).toBe(rules.projectAbbreviation)
  })
})
