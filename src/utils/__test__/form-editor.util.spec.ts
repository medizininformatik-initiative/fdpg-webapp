import { describe, expect, it } from 'vitest'
import {
  BasicFieldRequired,
  BasicFieldSwitch,
  FormElementType,
  type IBasicField,
  type IFormElement,
} from '@/types/form-definition.types'
import {
  adoptTypeOfUse,
  basicFieldsAsQuestions,
  canBeFollowUp,
  draftBody,
  draftChanges,
  fieldsPerPage,
  hasBrokenCondition,
  hasFollowUps,
  hasNoChanges,
  moveToPage,
  moveWithinPage,
  newElement,
  normalizeBasicRows,
  orderedForSave,
  snapshotForSave,
  takeOverIds,
  triggerCandidates,
} from '@/utils/form-editor.util'

const catalogue: IBasicField[] = [
  {
    key: 'typeOfUse',
    d2: '1.1',
    page: 5,
    switch: BasicFieldSwitch.AlwaysOn,
    required: BasicFieldRequired.Always,
  },
  { key: 'desiredStartTime', d2: '1.2', page: 6, switch: BasicFieldSwitch.OnOff, required: BasicFieldRequired.Never },
  {
    key: 'projectFunding',
    d2: '1.2',
    page: 6,
    switch: BasicFieldSwitch.OnOff,
    required: BasicFieldRequired.DataSourceChooses,
  },
  {
    key: 'fundingReferenceNumber',
    d2: '1.2',
    page: 6,
    switch: BasicFieldSwitch.WithParent,
    required: BasicFieldRequired.DataSourceChooses,
    parent: 'projectFunding',
  },
]

const question = (fieldId: string | undefined, page: number, extra: Partial<IFormElement> = {}): IFormElement => ({
  fieldId,
  page,
  order: 0,
  type: FormElementType.ShortText,
  label: { de: fieldId ?? 'neu', en: fieldId ?? 'new' },
  ...extra,
})

const choice = (fieldId: string, page: number, extra: Partial<IFormElement> = {}): IFormElement =>
  question(fieldId, page, {
    type: FormElementType.SingleChoice,
    options: [
      { optionId: `${fieldId}-a`, label: { de: 'A', en: 'A' } },
      { optionId: `${fieldId}-b`, label: { de: 'B', en: 'B' } },
    ],
    ...extra,
  })

describe('form-editor.util (FDPG-13)', () => {
  describe('newElement', () => {
    it('gives a choice question two empty options and an information text an empty text', () => {
      expect(newElement(FormElementType.Dropdown, 6).options).toHaveLength(2)
      expect(newElement(FormElementType.Info, 4).text).toEqual({})
      expect(newElement(FormElementType.Date, 3)).toMatchObject({ page: 3, required: false, retired: false })
      expect(newElement(FormElementType.Date, 3).options).toBeUndefined()
    })
  })

  describe('normalizeBasicRows', () => {
    it('gives a missing row the default: on, required only when always required', () => {
      expect(normalizeBasicRows(catalogue, [])).toEqual([
        { key: 'typeOfUse', enabled: true, required: true },
        { key: 'desiredStartTime', enabled: true, required: false },
        { key: 'projectFunding', enabled: true, required: false },
        { key: 'fundingReferenceNumber', enabled: true, required: false },
      ])
    })

    it('keeps always-on fields on, never-required fields optional and a dependent field off with its parent', () => {
      const rows = normalizeBasicRows(catalogue, [
        { key: 'typeOfUse', enabled: false, required: false },
        { key: 'desiredStartTime', enabled: true, required: true },
        { key: 'projectFunding', enabled: false, required: true },
        { key: 'fundingReferenceNumber', enabled: true, required: true },
      ])
      expect(rows).toEqual([
        { key: 'typeOfUse', enabled: true, required: true },
        { key: 'desiredStartTime', enabled: true, required: false },
        { key: 'projectFunding', enabled: false, required: false },
        { key: 'fundingReferenceNumber', enabled: false, required: false },
      ])
    })
  })

  describe('order and the save body', () => {
    const elements = [question('p6', 6), question(undefined, 4), question('p4', 4), question('p3', 3)]

    it('orders by page and keeps the list order within a page', () => {
      expect(orderedForSave(elements).map((element) => element.fieldId)).toEqual(['p3', undefined, 'p4', 'p6'])
    })

    it('numbers each page from 0 and sends no field id for a new element', () => {
      const body = draftBody([{ key: 'typeOfUse', enabled: true, required: true }], elements, {
        freeTextRequired: true,
      })
      expect(body.elements.map((element) => [element.page, element.order, element.fieldId])).toEqual([
        [3, 0, 'p3'],
        [4, 0, undefined],
        [4, 1, 'p4'],
        [6, 0, 'p6'],
      ])
      expect('fieldId' in body.elements[1]).toBe(false)
      expect(body.variables).toEqual({ freeTextRequired: true })
    })

    // S3: the editor's autosave leaves them out, as only `/ds/variables` writes them.
    it('leaves the page-3 settings out of the body unless they are given', () => {
      const body = draftBody([{ key: 'typeOfUse', enabled: true, required: true }], elements)
      expect('variables' in body).toBe(false)
      expect(body.elements).toHaveLength(4)
    })

    it('never sends "Required" for a heading or an information text', () => {
      const body = draftBody([], [question('h', 3, { type: FormElementType.Heading, required: true })], undefined)
      expect(body.elements[0].required).toBe(false)
      expect(body.variables).toBeUndefined()
    })

    it('takes over the ids the API gave new elements and options, in the order sent', () => {
      const added = newElement(FormElementType.SingleChoice, 4)
      const sent = snapshotForSave([question('p3', 3), added])
      takeOverIds(sent, [
        question('p3', 3),
        choice('new-id', 4, {
          options: [
            { optionId: 'o1', label: {} },
            { optionId: 'o2', label: {} },
          ],
        }),
      ])
      expect(added.fieldId).toBe('new-id')
      expect(added.options?.map((option) => option.optionId)).toEqual(['o1', 'o2'])
    })

    it('gives an option removed while the save ran its id, never the option after it', () => {
      const added = newElement(FormElementType.SingleChoice, 4)
      added.options = [{ label: { en: 'A' } }, { label: { en: 'B' } }, { label: { en: 'C' } }]
      const [optionA, optionB, optionC] = added.options
      const sent = snapshotForSave([added])
      added.options.splice(0, 1)
      takeOverIds(sent, [
        choice('new-id', 4, {
          options: [
            { optionId: 'oA', label: {} },
            { optionId: 'oB', label: {} },
            { optionId: 'oC', label: {} },
          ],
        }),
      ])
      expect(optionA.optionId).toBe('oA')
      expect(optionB.optionId).toBe('oB')
      expect(optionC.optionId).toBe('oC')
      expect(added.options.map((option) => option.optionId)).toEqual(['oB', 'oC'])
    })

    it('leaves out a help text or an example blank in both languages, and keeps one with text', () => {
      const body = draftBody(
        [],
        [
          question('blank', 5, { help: { de: '', en: ' ' }, example: {} }),
          question('filled', 5, { help: { de: '', en: 'Explain' } }),
        ],
        undefined,
      )
      expect('help' in body.elements[0]).toBe(false)
      expect('example' in body.elements[0]).toBe(false)
      expect(body.elements[1].help).toEqual({ de: '', en: 'Explain' })
    })
  })

  describe('fieldsPerPage', () => {
    it('counts the basic fields switched on and the questions not retired, without headings', () => {
      const counts = fieldsPerPage(
        catalogue,
        normalizeBasicRows(catalogue, [{ key: 'projectFunding', enabled: false, required: false }]),
        [question('a', 6), question('b', 6, { retired: true }), question('c', 6, { type: FormElementType.Heading })],
      )
      expect(counts.get(5)).toBe(1)
      expect(counts.get(6)).toBe(2)
      expect(counts.get(3)).toBe(0)
    })
  })

  describe('follow-up questions (FDPG-11)', () => {
    const trigger = choice('t', 5)
    const laterTrigger = choice('later', 7)
    const follower = question('f', 6, { condition: { fieldId: 't', optionIds: ['t-a'] } })
    const target = question('x', 6)
    const elements = [trigger, follower, target, laterTrigger]

    it('offers only saved choice questions before the question, without a rule of their own', () => {
      expect(triggerCandidates(elements, target)).toEqual([trigger])
      expect(triggerCandidates(elements, laterTrigger).map((element) => element.fieldId)).toEqual(['t'])
    })

    it('does not offer a retired question or one without saved options', () => {
      const retired = choice('r', 4, { retired: true })
      const unsaved = choice('u', 4, { options: [{ label: {} }, { label: {} }] })
      expect(triggerCandidates([retired, unsaved, target], target)).toEqual([])
    })

    it('knows a trigger and a broken rule', () => {
      expect(hasFollowUps(elements, trigger)).toBe(true)
      expect(hasFollowUps(elements, target)).toBe(false)
      expect(hasBrokenCondition(elements, follower)).toBe(false)
      expect(hasBrokenCondition([{ ...trigger, retired: true }, follower], follower)).toBe(true)
      expect(hasBrokenCondition([follower], follower)).toBe(true)
    })
  })

  describe('moving', () => {
    it('moves up and down among the questions of the same page only', () => {
      const a = question('a', 5)
      const other = question('other', 6)
      const b = question('b', 5)
      const list = [a, other, b]
      moveWithinPage(list, b, -1)
      expect(list.map((element) => element.fieldId)).toEqual(['b', 'other', 'a'])
      moveWithinPage(list, b, -1)
      expect(list.map((element) => element.fieldId)).toEqual(['b', 'other', 'a'])
    })

    it('moves a question to the end of another page', () => {
      const a = question('a', 5)
      const b = question('b', 6)
      const list = [a, b]
      moveToPage(list, a, 6)
      expect(list).toEqual([b, a])
      expect(a.page).toBe(6)
    })
  })

  describe('"Type of use", the basic field asked as a question (FDPG-7)', () => {
    const typeOfUse = () =>
      choice('tou', 5, { type: FormElementType.MultipleChoice, basicField: 'typeOfUse', required: true })

    it('sends the marker with the question', () => {
      const body = draftBody([], [typeOfUse(), question('own', 5)], undefined)
      expect(body.elements[0].basicField).toBe('typeOfUse')
      expect('basicField' in body.elements[1]).toBe(false)
    })

    it('keeps the question first on its page: it does not move, and nothing moves above it', () => {
      const tou = typeOfUse()
      const own = question('own', 5)
      const list = [tou, own]
      moveWithinPage(list, tou, 1)
      moveWithinPage(list, own, -1)
      moveToPage(list, tou, 6)
      expect(list).toEqual([tou, own])
      expect(tou.page).toBe(5)
    })

    it('is never a follow-up, but can open follow-ups', () => {
      const tou = typeOfUse()
      const later = question('later', 6)
      expect(canBeFollowUp(tou)).toBe(false)
      expect(triggerCandidates([tou, later], later)).toEqual([tou])
    })

    it('counts once on its page, as a question and not again as a basic field', () => {
      const elements = [typeOfUse()]
      expect(basicFieldsAsQuestions(elements)).toEqual(new Set(['typeOfUse']))
      expect(fieldsPerPage(catalogue, normalizeBasicRows(catalogue, []), elements).get(5)).toBe(1)
    })

    it('adds the question the API answered with when the list has none, first, and only once', () => {
      const own = question('own', 5)
      const list = [own]
      const answered = [{ ...own }, typeOfUse()]
      expect(adoptTypeOfUse(list, answered)).toBe(true)
      expect(list.map((element) => element.fieldId)).toEqual(['tou', 'own'])
      expect(list[0]).not.toBe(answered[1])
      expect(adoptTypeOfUse(list, answered)).toBe(false)
      expect(list).toHaveLength(2)
      expect(adoptTypeOfUse([own], [own])).toBe(false)
    })

    it('sends the info text of a Type of use option, and leaves out one blank in both languages', () => {
      const tou = typeOfUse()
      tou.options![0].help = { de: 'Hilfe', en: 'Help' }
      tou.options![1].help = { de: ' ', en: '' }
      const body = draftBody([], [tou], undefined)
      expect(body.elements[0].options![0].help).toEqual({ de: 'Hilfe', en: 'Help' })
      expect('help' in body.elements[0].options![1]).toBe(false)
    })

    it('never sends an option info text for another choice question', () => {
      const own = choice('own', 5)
      own.options![0].help = { de: 'Hilfe', en: 'Help' }
      const body = draftBody([], [own], undefined)
      expect('help' in body.elements[0].options![0]).toBe(false)
    })
  })

  describe('draftChanges', () => {
    const live = {
      basicFields: normalizeBasicRows(catalogue, []),
      elements: [
        question('kept', 5),
        question('edited', 5),
        question('dropped', 6),
        question('back', 6, { retired: true }),
      ],
    }

    it('lists added, changed, retired, asked-again questions and changed basic fields against the live version', () => {
      const draft = {
        basicFields: normalizeBasicRows(catalogue, [{ key: 'desiredStartTime', enabled: false, required: false }]),
        elements: [
          question('kept', 5),
          question('edited', 5, { label: { de: 'neu', en: 'new' } }),
          question('dropped', 6, { retired: true }),
          question('back', 6),
          question(undefined, 7),
        ],
      }
      const changes = draftChanges(draft, live)
      expect(changes.added.map((element) => element.fieldId)).toEqual([undefined])
      expect(changes.changed.map((element) => element.fieldId)).toEqual(['edited'])
      expect(changes.retired.map((element) => element.fieldId)).toEqual(['dropped'])
      expect(changes.askedAgain.map((element) => element.fieldId)).toEqual(['back'])
      expect(changes.basicFields.map((row) => row.key)).toEqual(['desiredStartTime'])
      expect(hasNoChanges(changes)).toBe(false)
    })

    it('finds no change in an unchanged copy, whatever its order number', () => {
      const changes = draftChanges(
        { ...live, elements: live.elements.map((element) => ({ ...element, order: 7 })) },
        live,
      )
      expect(hasNoChanges(changes)).toBe(true)
    })

    it('finds no change in a question that only gained an empty help text or example', () => {
      const changes = draftChanges(
        {
          ...live,
          elements: live.elements.map((element) => ({ ...element, help: { de: '', en: '' }, example: {} })),
        },
        live,
      )
      expect(hasNoChanges(changes)).toBe(true)
    })

    it('counts every question as added for version 1, and leaves the basic fields to the count', () => {
      const changes = draftChanges({ basicFields: live.basicFields, elements: [question(undefined, 5)] })
      expect(changes.added).toHaveLength(1)
      expect(changes.basicFields).toEqual([])
    })

    it('reads a basic field missing from an older live version as asked and not required (FDPG-7)', () => {
      const older = { basicFields: [], elements: [] }
      const asked = draftChanges(
        { basicFields: [{ key: 'projectAbbreviation', enabled: true, required: false }], elements: [] },
        older,
      )
      expect(asked.basicFields).toEqual([])
      const switchedOff = draftChanges(
        { basicFields: [{ key: 'projectAbbreviation', enabled: false, required: false }], elements: [] },
        older,
      )
      expect(switchedOff.basicFields.map((row) => row.key)).toEqual(['projectAbbreviation'])
    })

    it('does not report a field the catalogue always requires and added after the live version (18 December 2026)', () => {
      const withUser: IBasicField[] = [
        ...catalogue,
        {
          key: 'projectUser',
          d2: '1.3',
          page: 7,
          switch: BasicFieldSwitch.AlwaysOn,
          required: BasicFieldRequired.Always,
        },
      ]
      const older = { basicFields: normalizeBasicRows(catalogue, []), elements: [] }
      const draft = { basicFields: normalizeBasicRows(withUser, older.basicFields), elements: [] }

      expect(draftChanges(draft, older, withUser).basicFields).toEqual([])
      // Without the catalogue the row is read as not required, which reported "User: required".
      expect(draftChanges(draft, older).basicFields.map((row) => row.key)).toEqual(['projectUser'])
    })
  })
})
