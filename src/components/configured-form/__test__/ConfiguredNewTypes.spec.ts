import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { ref } from 'vue'
import ConfiguredQuestion from '@/components/configured-form/ConfiguredQuestion.vue'
import ConfiguredQuestionList from '@/components/configured-form/ConfiguredQuestionList.vue'
import ConfiguredTextElement from '@/components/configured-form/ConfiguredTextElement.vue'
import ConfiguredPartSummary from '@/components/configured-form/ConfiguredPartSummary.vue'
import {
  ElementWidth,
  FormElementType,
  type IFormElement,
  ShortTextFormat,
  TextEmphasis,
} from '@/types/form-definition.types'

const locale = ref('en')
vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({ t: (key: string) => key, locale })),
}))

const element = (fieldId: string, type: FormElementType, overrides: Partial<IFormElement> = {}): IFormElement => ({
  fieldId,
  page: 4,
  order: 0,
  type,
  label: { de: `Frage ${fieldId}`, en: `Question ${fieldId}` },
  ...overrides,
})

const global = { plugins: [ElementPlus] }

describe('the FDPG-10 types in the wizard, the preview and the summary', () => {
  beforeEach(() => {
    locale.value = 'en'
    document.body.innerHTML = ''
  })

  describe('ConfiguredQuestion.vue', () => {
    it('offers the suggestions of a list in the screen language and stores own entries as clean texts', async () => {
      const list = element('l', FormElementType.SuggestList, {
        options: [
          { optionId: 'a', label: { de: 'Ernährung', en: 'Nutrition' } },
          { optionId: 'b', label: { de: 'Diabetes', en: 'Diabetes' } },
        ],
      })
      const wrapper = mount(ConfiguredQuestion, { props: { element: list, modelValue: ['Nutrition'] }, global })
      const select = wrapper.findComponent({ name: 'ElSelect' })
      expect(select.props('multiple')).toBe(true)
      expect(select.props('allowCreate')).toBe(true)
      expect(select.props('modelValue')).toEqual(['Nutrition'])
      expect(wrapper.findAllComponents({ name: 'ElOption' }).map((option) => option.props('value'))).toEqual([
        'Nutrition',
        'Diabetes',
      ])
      select.vm.$emit('update:modelValue', ['Nutrition', '  my entry  ', '', 'Nutrition', 'x'.repeat(600)])
      expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual([['Nutrition', 'my entry', 'x'.repeat(500)]])
      select.vm.$emit('update:modelValue', [])
      expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual([undefined])
    })

    it('stores a date range as from and to, and shows a stored one', () => {
      const wrapper = mount(ConfiguredQuestion, {
        props: {
          element: element('r', FormElementType.DateRange),
          modelValue: { from: '2027-01-01', to: '2027-02-01' },
        },
        global,
      })
      const picker = wrapper.findComponent({ name: 'ElDatePicker' })
      expect(picker.props('type')).toBe('daterange')
      expect(picker.props('modelValue')).toEqual(['2027-01-01', '2027-02-01'])
      picker.vm.$emit('update:modelValue', ['2027-03-01', '2027-04-01'])
      expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual([{ from: '2027-03-01', to: '2027-04-01' }])
      picker.vm.$emit('update:modelValue', null)
      expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual([undefined])
    })

    it('sets the phone keyboard of a format and says what is wrong with the format', () => {
      const mail = element('m', FormElementType.ShortText, { format: ShortTextFormat.Email })
      const wrapper = mount(ConfiguredQuestion, {
        props: { element: mail, modelValue: 'anna@', missing: true, problem: 'ANSWER_INVALID_FORMAT' },
        global,
      })
      expect(wrapper.find('input').attributes('inputmode')).toBe('email')
      expect(wrapper.find('[data-testid="configured-question-error"]').text()).toBe(
        'proposal.configuredForm_invalidFormat_EMAIL',
      )
    })

    it('says when a date range ends before it starts', () => {
      const wrapper = mount(ConfiguredQuestion, {
        props: { element: element('r', FormElementType.DateRange), missing: true, problem: 'ANSWER_RANGE_ORDER' },
        global,
      })
      expect(wrapper.find('[data-testid="configured-question-error"]').text()).toBe(
        'proposal.answerProblem_ANSWER_RANGE_ORDER',
      )
    })

    it('maps a width to one of its own classes', () => {
      const short = mount(ConfiguredQuestion, {
        props: { element: element('s', FormElementType.ShortText, { width: ElementWidth.Short }) },
        global,
      })
      expect(short.classes()).toContain('configured-question--short')
      const full = mount(ConfiguredQuestion, { props: { element: element('f', FormElementType.ShortText) }, global })
      expect(full.classes().some((name) => name.startsWith('configured-question--'))).toBe(false)
    })
  })

  describe('ConfiguredQuestionList.vue', () => {
    const elements = [
      element('choice', FormElementType.SingleChoice, {
        order: 0,
        options: [
          { optionId: 'yes', label: { en: 'Yes' } },
          { optionId: 'no', label: { en: 'No' } },
        ],
      }),
      element('g', FormElementType.Group, { order: 1, label: { en: 'Contact' } }),
      element('outside', FormElementType.ShortText, { order: 2 }),
      element('member', FormElementType.ShortText, { order: 3, groupId: 'g' }),
      element('follow', FormElementType.DateRange, {
        order: 4,
        groupId: 'g',
        condition: { fieldId: 'choice', optionIds: ['yes'] },
      }),
    ]

    it('shows a group as a fieldset with its questions in it, follow-ups included', () => {
      const wrapper = mount(ConfiguredQuestionList, {
        props: { elements, page: 4, modelValue: { choice: 'yes' } },
        global,
      })
      const group = wrapper.find('[data-testid="configured-group-g"]')
      expect(group.element.tagName).toBe('FIELDSET')
      expect(group.find('legend').text()).toBe('Contact')
      expect(group.find('[data-testid="configured-question-member"]').exists()).toBe(true)
      expect(group.find('[data-testid="configured-question-follow"]').exists()).toBe(true)
      expect(group.find('[data-testid="configured-question-outside"]').exists()).toBe(false)
    })

    it('hides a follow-up in a group while its trigger is not chosen', () => {
      const wrapper = mount(ConfiguredQuestionList, {
        props: { elements, page: 4, modelValue: { choice: 'no' } },
        global,
      })
      expect(wrapper.find('[data-testid="configured-question-follow"]').exists()).toBe(false)
      expect(wrapper.find('[data-testid="configured-question-member"]').exists()).toBe(true)
    })

    it('leaves out a group none of whose questions shows', () => {
      const onlyFollowUp = elements.filter((item) => item.fieldId !== 'member')
      const wrapper = mount(ConfiguredQuestionList, {
        props: { elements: onlyFollowUp, page: 4, modelValue: {} },
        global,
      })
      expect(wrapper.find('[data-testid="configured-group-g"]').exists()).toBe(false)
    })

    it('marks a half date range and a wrong format after "Next Step"', () => {
      const wrapper = mount(ConfiguredQuestionList, {
        props: {
          elements: [
            element('r', FormElementType.DateRange),
            element('n', FormElementType.ShortText, { order: 1, format: ShortTextFormat.Number }),
          ],
          page: 4,
          modelValue: { r: { from: '2027-01-01' }, n: 'ten' },
          showMissing: true,
        },
        global,
      })
      const errors = wrapper.findAll('[data-testid="configured-question-error"]').map((error) => error.text())
      expect(errors).toEqual(['proposal.answerProblem_ANSWER_REQUIRED', 'proposal.configuredForm_invalidFormat_NUMBER'])
    })
  })

  describe('ConfiguredTextElement.vue', () => {
    it('shows a formatted text as the formatting the API kept, with a title', () => {
      const wrapper = mount(ConfiguredTextElement, {
        props: {
          element: element('f', FormElementType.FormattedText, {
            label: { en: 'Fees' },
            text: { en: '<p>Pay <strong>nothing</strong></p>' },
          }),
        },
        global,
      })
      expect(wrapper.find('strong.configured-text-element__title').text()).toBe('Fees')
      expect(wrapper.find('.configured-text-element__formatted').html()).toContain('<strong>nothing</strong>')
      expect(wrapper.classes()).toContain('configured-text-element--info')
    })

    it('keeps an information text plain and gives it the chosen emphasis', () => {
      const wrapper = mount(ConfiguredTextElement, {
        props: {
          element: element('i', FormElementType.Info, {
            text: { en: '<b>as typed</b>' },
            emphasis: TextEmphasis.Important,
          }),
        },
        global,
      })
      expect(wrapper.find('.configured-text-element__text').text()).toBe('<b>as typed</b>')
      expect(wrapper.classes()).toContain('configured-text-element--important')
      const plain = mount(ConfiguredTextElement, {
        props: { element: element('p', FormElementType.Info, { text: { en: 'x' }, emphasis: TextEmphasis.Plain }) },
        global,
      })
      expect(plain.classes()).toContain('configured-text-element--plain')
    })
  })

  describe('ConfiguredPartSummary.vue', () => {
    it('shows a group as a heading over its questions, the new answers as text, and no formatted text', () => {
      const wrapper = mount(ConfiguredPartSummary, {
        props: {
          parts: [
            {
              key: 'RKI',
              shortName: 'RKI',
              answers: { r: { from: '2027-01-02', to: '2027-03-04' }, l: ['Diabetes', 'own'] },
              form: {
                basicFields: [],
                variables: {},
                elements: [
                  element('g', FormElementType.Group, { order: 0, label: { en: 'Study period' } }),
                  element('f', FormElementType.FormattedText, { order: 1, text: { en: '<p>Read me</p>' } }),
                  element('r', FormElementType.DateRange, { order: 2, groupId: 'g' }),
                  element('l', FormElementType.SuggestList, { order: 3 }),
                ],
              },
            },
          ] as never,
        },
        global,
      })
      const page = wrapper.find('[data-testid="configured-part-summary-page-RKI-4"]')
      expect(page.find('.configured-part-summary__heading').text()).toBe('Study period')
      expect(page.text()).not.toContain('Read me')
      expect(wrapper.find('[data-testid="configured-part-summary-answer-r"] dd').text()).toBe('01/02/2027 - 03/04/2027')
      expect(wrapper.find('[data-testid="configured-part-summary-answer-l"] dd').text()).toBe('Diabetes, own')
    })
  })
})
