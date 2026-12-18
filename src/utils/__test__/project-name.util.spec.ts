import { describe, expect, it } from 'vitest'
import { projectDisplayName, projectFileName } from '@/utils/project-name.util'

describe('project-name.util (FDPG-7)', () => {
  describe('projectDisplayName', () => {
    it('shows the abbreviation when there is one, as for every MII application', () => {
      expect(
        projectDisplayName({
          _id: 'id-1',
          projectAbbreviation: 'ABC',
          projectTitle: 'A title',
          userProject: { generalProjectInformation: { projectTitle: 'Another title' } },
        }),
      ).toBe('ABC')
    })

    it('falls back to the title of a list entry when the abbreviation is empty or blank', () => {
      expect(projectDisplayName({ _id: 'id-1', projectAbbreviation: '', projectTitle: ' A title ' })).toBe('A title')
      expect(projectDisplayName({ _id: 'id-1', projectAbbreviation: '  ', projectTitle: 'A title' })).toBe('A title')
    })

    it('falls back to the title inside a full application', () => {
      expect(
        projectDisplayName({
          _id: 'id-1',
          projectAbbreviation: null,
          userProject: { generalProjectInformation: { projectTitle: 'Full title' } },
        }),
      ).toBe('Full title')
    })

    it('falls back to the id before a title is typed in, and to nothing without a project', () => {
      expect(projectDisplayName({ _id: 'id-1', projectTitle: ' ', userProject: null })).toBe('id-1')
      expect(projectDisplayName({})).toBe('')
      expect(projectDisplayName(undefined)).toBe('')
      expect(projectDisplayName(null)).toBe('')
    })
  })

  describe('projectFileName', () => {
    it('uses the abbreviation, else the id, never the title', () => {
      expect(projectFileName({ _id: 'id-1', projectAbbreviation: 'ABC' })).toBe('ABC')
      expect(projectFileName({ _id: 'id-1', projectAbbreviation: ' ' })).toBe('id-1')
      expect(projectFileName({ _id: 'id-1' })).toBe('id-1')
      expect(projectFileName(undefined)).toBe('')
    })
  })
})
