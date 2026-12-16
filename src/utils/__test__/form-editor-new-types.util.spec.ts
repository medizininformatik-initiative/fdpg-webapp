import { describe, expect, it } from 'vitest'
import {
  ElementWidth,
  FormElementType,
  type IFormElement,
  ShortTextFormat,
  TextEmphasis,
} from '@/types/form-definition.types'
import {
  canBeFollowUp,
  draftBody,
  EDITOR_ELEMENT_TYPES,
  groupCandidates,
  joinGroup,
  moveToPage,
  newElement,
  releaseMembers,
} from '@/utils/form-editor.util'

const element = (fieldId: string, type: FormElementType, overrides: Partial<IFormElement> = {}): IFormElement => ({
  fieldId,
  page: 4,
  order: 0,
  type,
  label: { de: fieldId, en: fieldId },
  ...overrides,
})

describe('form-editor.util: the FDPG-10 types', () => {
  it('offers every type of FDPG-10 under "Add to this page"', () => {
    expect(EDITOR_ELEMENT_TYPES).toEqual(
      expect.arrayContaining([
        FormElementType.Group,
        FormElementType.SuggestList,
        FormElementType.DateRange,
        FormElementType.FormattedText,
      ]),
    )
    expect(EDITOR_ELEMENT_TYPES).toHaveLength(12)
  })

  it('starts a list with suggestions with two empty suggestions and a formatted text with an empty text', () => {
    expect(newElement(FormElementType.SuggestList, 5).options).toEqual([{ label: {} }, { label: {} }])
    expect(newElement(FormElementType.FormattedText, 5).text).toEqual({})
    expect(newElement(FormElementType.Group, 5).options).toBeUndefined()
    expect(newElement(FormElementType.DateRange, 5).options).toBeUndefined()
  })

  it('sends the group, the format and the basic styles, and leaves out what is not set', () => {
    const [mail, info] = draftBody(
      [],
      [
        element('m', FormElementType.ShortText, {
          groupId: 'g',
          format: ShortTextFormat.Email,
          width: ElementWidth.Short,
        }),
        element('i', FormElementType.Info, { text: { en: 'Note' }, emphasis: TextEmphasis.Important }),
      ],
    ).elements
    expect(mail).toMatchObject({ groupId: 'g', format: 'EMAIL', width: 'SHORT' })
    expect(info).toMatchObject({ emphasis: 'IMPORTANT' })
    expect(info).not.toHaveProperty('groupId')
    expect(info).not.toHaveProperty('format')
    expect(info).not.toHaveProperty('width')
  })

  it('never makes a group a follow-up', () => {
    expect(canBeFollowUp(element('g', FormElementType.Group))).toBe(false)
    expect(canBeFollowUp(element('f', FormElementType.FormattedText))).toBe(true)
  })

  it('offers the saved groups of the same page, not to a group itself', () => {
    const group = element('g', FormElementType.Group)
    const unsaved = { ...element('', FormElementType.Group), fieldId: undefined }
    const elsewhere = element('g5', FormElementType.Group, { page: 5 })
    const retired = element('gr', FormElementType.Group, { retired: true })
    const question = element('q', FormElementType.ShortText)
    const elements = [group, unsaved, elsewhere, retired, question]
    expect(groupCandidates(elements, question)).toEqual([group])
    expect(groupCandidates(elements, group)).toEqual([])
  })

  it('moves a joining question right after the last question of the group, and lets it leave', () => {
    const group = element('g', FormElementType.Group)
    const member = element('m', FormElementType.ShortText, { groupId: 'g' })
    const between = element('b', FormElementType.ShortText)
    const joining = element('j', FormElementType.DateRange)
    const elements = [group, member, between, joining]
    joinGroup(elements, joining, 'g')
    expect(elements.map((item) => item.fieldId)).toEqual(['g', 'm', 'j', 'b'])
    expect(joining.groupId).toBe('g')
    joinGroup(elements, joining, undefined)
    expect(joining.groupId).toBeUndefined()
    expect(elements.map((item) => item.fieldId)).toEqual(['g', 'm', 'j', 'b'])
  })

  it("takes a group's questions along to another page, and takes a question moved alone out of its group", () => {
    const group = element('g', FormElementType.Group)
    const member = element('m', FormElementType.ShortText, { groupId: 'g' })
    const other = element('o', FormElementType.ShortText, { groupId: 'g' })
    const elements = [group, member, other]
    moveToPage(elements, other, 6)
    expect(other).toMatchObject({ page: 6 })
    expect(other.groupId).toBeUndefined()
    moveToPage(elements, group, 5)
    expect(elements.map((item) => `${item.fieldId}:${item.page}`)).toEqual(['o:6', 'g:5', 'm:5'])
    expect(member.groupId).toBe('g')
  })

  it('frees the questions of a group that leaves', () => {
    const group = element('g', FormElementType.Group)
    const member = element('m', FormElementType.ShortText, { groupId: 'g' })
    releaseMembers([group, member], group)
    expect(member.groupId).toBeUndefined()
  })
})
