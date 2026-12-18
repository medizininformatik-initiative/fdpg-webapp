import {
  BasicFieldRequired,
  BasicFieldSwitch,
  FormElementType,
  WizardPage,
  type IBasicField,
  type IFormElement,
} from '@/types/form-definition.types'
import { compareFormVersions, plainExcerpt, type IComparedForm } from '@/utils/form-version-changes'
import { describe, expect, it } from 'vitest'

const catalogue: IBasicField[] = [
  {
    key: 'projectTitle',
    d2: '1.2',
    page: WizardPage.ProjectDetails,
    switch: BasicFieldSwitch.AlwaysOn,
    required: BasicFieldRequired.Always,
  },
  {
    key: 'keywords',
    d2: '1.2',
    page: WizardPage.ProjectDetails,
    switch: BasicFieldSwitch.OnOff,
    required: BasicFieldRequired.DataSourceChooses,
  },
]

const question = (overrides: Partial<IFormElement> = {}): IFormElement => ({
  fieldId: 'q1',
  page: 4,
  order: 1,
  type: FormElementType.SingleChoice,
  label: { en: 'Cohort', de: 'Kohorte' },
  required: false,
  options: [
    { optionId: 'o1', label: { en: 'Adults' } },
    { optionId: 'o2', label: { en: 'Children' } },
  ],
  ...overrides,
})

const form = (overrides: Partial<IComparedForm> = {}): IComparedForm => ({
  basicFields: [
    { key: 'projectTitle', enabled: true, required: true },
    { key: 'keywords', enabled: true, required: false },
  ],
  elements: [question()],
  variables: {},
  ...overrides,
})

const compare = (before: IComparedForm, after: IComparedForm) => compareFormVersions(before, after, catalogue, 'en')

describe('compareFormVersions', () => {
  it('finds nothing between two equal versions', () => {
    expect(compare(form(), form())).toEqual([])
  })

  it('lists an added and a removed question on their pages', () => {
    const added = question({ fieldId: 'q2', page: 5, label: { en: 'Purpose' } })
    const changes = compare(form(), form({ elements: [added] }))

    expect(changes).toEqual([
      { type: 'removed', item: expect.objectContaining({ fieldId: 'q1' }), page: 4, details: [{ key: 'removed' }] },
      { type: 'added', item: expect.objectContaining({ fieldId: 'q2' }), page: 5, details: [{ key: 'added' }] },
    ])
  })

  it('treats a retired question as removed, and does not list it again once retired', () => {
    expect(compare(form(), form({ elements: [question({ retired: true })] }))[0].type).toBe('removed')
    expect(compare(form({ elements: [question({ retired: true })] }), form({ elements: [] }))).toEqual([])
  })

  it('says in plain words what changed in a question', () => {
    const changed = question({
      label: { en: 'Which cohort?', de: 'Kohorte' },
      help: { en: 'Pick one' },
      required: true,
      options: [
        { optionId: 'o1', label: { en: 'Grown-ups' } },
        { optionId: 'o3', label: { en: 'Elderly' }, specify: true },
      ],
      condition: { fieldId: 'q0', optionIds: ['x'] },
    })

    const [change] = compare(form(), form({ elements: [changed] }))

    expect(change.type).toBe('changed')
    expect(change.details).toEqual([
      { key: 'label', params: { before: 'Cohort' } },
      { key: 'help' },
      { key: 'nowRequired' },
      { key: 'condition' },
      { key: 'optionRenamed', params: { before: 'Adults', after: 'Grown-ups' } },
      { key: 'optionAdded', params: { option: 'Elderly' } },
      { key: 'optionRemoved', params: { option: 'Children' } },
    ])
  })

  it('names a question moved to another page and a changed character limit', () => {
    const before = question({ type: FormElementType.LongText, options: undefined, maxLength: 500 })
    const after = { ...before, page: 6, maxLength: 1000 }

    const [change] = compare(form({ elements: [before] }), form({ elements: [after] }))

    expect(change.page).toBe(6)
    expect(change.details).toEqual([
      { key: 'movedFromPage', params: { page: 4 } },
      { key: 'maxLength', params: { before: 500, after: 1000 } },
    ])
  })

  it('ignores a new position on the same page', () => {
    expect(compare(form(), form({ elements: [question({ order: 7 })] }))).toEqual([])
  })

  it('names settings added later (group, format, layout) together', () => {
    const [change] = compare(form(), form({ elements: [{ ...question(), width: 'SHORT' } as IFormElement] }))

    expect(change.details).toEqual([{ key: 'otherSettings' }])
  })

  it('lists a basic field switched off, and one that became optional', () => {
    const changes = compare(
      form(),
      form({
        basicFields: [
          { key: 'projectTitle', enabled: true, required: true },
          { key: 'keywords', enabled: false, required: false },
        ],
      }),
    )
    expect(changes).toEqual([
      {
        type: 'changed',
        item: { kind: 'basicField', key: 'keywords' },
        page: WizardPage.ProjectDetails,
        details: [{ key: 'switchedOff' }],
      },
    ])

    const optional = compare(
      form({ basicFields: [{ key: 'keywords', enabled: true, required: true }] }),
      form({ basicFields: [{ key: 'keywords', enabled: true, required: false }] }),
    )
    expect(optional.find((change) => change.item.kind === 'basicField')?.details).toEqual([{ key: 'nowOptional' }])
  })

  it("lists page 3's free-text settings", () => {
    const [change] = compare(
      form(),
      form({ variables: { freeTextLabel: { en: 'More?' }, freeTextInfo: { en: 'Hint' }, freeTextRequired: true } }),
    )

    expect(change).toEqual({
      type: 'changed',
      item: { kind: 'freeText' },
      page: WizardPage.Variables,
      details: [{ key: 'freeTextLabel' }, { key: 'freeTextInfo' }, { key: 'nowRequired' }],
    })
  })

  it("lists the data source's notes (page 2) and statements (page 9)", () => {
    const statement = (statementId: string, en: string) => ({ statementId, text: { en } })
    const changes = compare(
      form({ statements: [statement('s1', '<p>I agree</p>'), statement('s2', 'Old')] }),
      form({
        notes: [{ type: 'TEXT', text: { en: 'Read this' } } as never],
        statements: [statement('s1', '<p>I fully agree</p>'), statement('s3', 'New')],
      }),
    )

    expect(changes.map((change) => [change.page, change.type, change.item.kind])).toEqual([
      [2, 'added', 'notes'],
      [9, 'changed', 'statement'],
      [9, 'added', 'statement'],
      [9, 'removed', 'statement'],
    ])
  })

  it('orders the changes by page: basic fields, then the free text, then the questions', () => {
    const changes = compare(
      form(),
      form({
        basicFields: [{ key: 'keywords', enabled: false, required: false }],
        variables: { freeTextRequired: true },
        elements: [question({ page: 3, required: true })],
      }),
    )

    expect(changes.map((change) => [change.page, change.item.kind])).toEqual([
      [3, 'freeText'],
      [3, 'question'],
      [6, 'basicField'],
    ])
  })
})

describe('plainExcerpt', () => {
  it('turns formatted text into one short plain line', () => {
    expect(plainExcerpt('<p>I&nbsp;agree</p>\n<ul><li>to &amp; with</li></ul>')).toBe('I agree to & with')
    expect(plainExcerpt('a'.repeat(200), 10)).toBe('aaaaaaaaa…')
  })
})
