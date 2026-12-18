import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { defineComponent, h, ref } from 'vue'
import ConfiguredQuestion from '@/components/configured-form/ConfiguredQuestion.vue'
import ConfiguredQuestionList from '@/components/configured-form/ConfiguredQuestionList.vue'
import ConfiguredTextElement from '@/components/configured-form/ConfiguredTextElement.vue'
import { FormElementType, type IFormElement } from '@/types/form-definition.types'

const locale = ref('en')
vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({ t: (key: string) => key, locale })),
}))

const options = [
  { optionId: 'yes', label: { de: 'Ja', en: 'Yes' } },
  { optionId: 'other', label: { de: 'Andere', en: 'Other' }, specify: true },
]

const element = (type: FormElementType, overrides: Partial<IFormElement> = {}): IFormElement => ({
  fieldId: 'f1',
  page: 4,
  order: 0,
  type,
  label: { de: 'Frage', en: 'Question' },
  ...overrides,
})

const mountQuestion = (props: Record<string, unknown>) =>
  mount(ConfiguredQuestion, {
    props: props as never,
    global: { plugins: [ElementPlus] },
    attachTo: document.body,
  })

describe('ConfiguredQuestion.vue (FDPG-10)', () => {
  beforeEach(() => {
    locale.value = 'en'
    document.body.innerHTML = ''
  })

  it('shows the label in the screen language and marks a required question', () => {
    const wrapper = mountQuestion({ element: element(FormElementType.ShortText, { required: true }) })
    expect(wrapper.find('label').text()).toContain('Question')
    expect(wrapper.find('.configured-question__required').exists()).toBe(true)
  })

  it('shows the German label when the screen is German', () => {
    locale.value = 'de'
    const wrapper = mountQuestion({ element: element(FormElementType.ShortText) })
    expect(wrapper.find('label').text()).toContain('Frage')
  })

  it('renders a short text with its limit and passes typing on', async () => {
    const wrapper = mountQuestion({ element: element(FormElementType.ShortText, { maxLength: 80 }) })
    const input = wrapper.find('input')
    expect(input.attributes('maxlength')).toBe('80')
    await input.setValue('Kurz')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['Kurz'])
  })

  it('shows the full example text of a long text in a box that stays (FDPG-23)', () => {
    const example = 'E'.repeat(5000)
    const wrapper = mountQuestion({
      element: element(FormElementType.LongText, { example: { de: 'B', en: example } }),
      modelValue: 'typed',
    })
    expect(wrapper.find('[data-testid="configured-question-example"]').text()).toContain(example)
    const textarea = wrapper.find('textarea')
    expect(textarea.attributes('maxlength')).toBe('10000')
    expect(textarea.attributes('placeholder')).toBeUndefined()
  })

  it('puts the example box under the field (FDPG-23)', () => {
    const wrapper = mountQuestion({ element: element(FormElementType.LongText, { example: { en: 'Example' } }) })
    const field = wrapper.find('textarea').element
    const box = wrapper.find('[data-testid="configured-question-example"]').element
    expect(field.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('names the date format in the screen language', () => {
    const placeholder = () =>
      mountQuestion({ element: element(FormElementType.Date) })
        .find('input')
        .attributes('placeholder')
    expect(placeholder()).toBe('DD.MM.YYYY')
    locale.value = 'de'
    expect(placeholder()).toBe('TT.MM.JJJJ')
  })

  it('renders single choice as radio buttons', async () => {
    const wrapper = mountQuestion({ element: element(FormElementType.SingleChoice, { options }) })
    const radios = wrapper.findAll('input[type="radio"]')
    expect(radios).toHaveLength(2)
    await radios[0].setValue(true)
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['yes'])
  })

  it('renders multiple choice as checkboxes', async () => {
    const wrapper = mountQuestion({ element: element(FormElementType.MultipleChoice, { options }), modelValue: [] })
    const boxes = wrapper.findAll('input[type="checkbox"]')
    expect(boxes).toHaveLength(2)
    await boxes[1].setValue(true)
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([['other']])
  })

  it('renders a dropdown and a date picker', () => {
    expect(
      mountQuestion({ element: element(FormElementType.Dropdown, { options }) })
        .find('.el-select')
        .exists(),
    ).toBe(true)
    expect(
      mountQuestion({ element: element(FormElementType.Date) })
        .find('.el-date-editor')
        .exists(),
    ).toBe(true)
  })

  it('opens "please specify" only while its option is chosen, limited to 500 characters', () => {
    const closed = mountQuestion({ element: element(FormElementType.SingleChoice, { options }), modelValue: 'yes' })
    expect(closed.find('[data-testid="configured-question-specify"]').exists()).toBe(false)

    const open = mountQuestion({ element: element(FormElementType.SingleChoice, { options }), modelValue: 'other' })
    // Element Plus passes the test id on to the input element itself.
    const specify = open.find('input[data-testid="configured-question-specify"]')
    expect(specify.attributes('maxlength')).toBe('500')
  })

  it('asks for the text when "Other" is chosen and only the text is missing', () => {
    const wrapper = mountQuestion({
      element: element(FormElementType.Dropdown, { options, required: true }),
      modelValue: 'other',
      missing: true,
    })
    const error = wrapper.get('[data-testid="configured-question-error"]')
    expect(error.text()).toBe('proposal.configuredForm_pleaseSpecify')
    const text = wrapper.get('input[data-testid="configured-question-specify"]')
    expect(text.attributes('aria-describedby')).toBe(error.attributes('id'))
    expect(wrapper.get('.configured-question').classes()).toContain('is-specify-missing')
  })

  it('is read-only in the preview', () => {
    const wrapper = mountQuestion({ element: element(FormElementType.ShortText), readOnly: true })
    expect(wrapper.find('input').attributes('disabled')).toBeDefined()
  })
})

describe('ConfiguredQuestionList.vue', () => {
  const elements = [
    element(FormElementType.ShortText, { fieldId: 'b', order: 1, label: { en: 'Second' } }),
    element(FormElementType.ShortText, { fieldId: 'a', order: 0, label: { en: 'First' } }),
    element(FormElementType.ShortText, { fieldId: 'gone', order: 2, retired: true, label: { en: 'Retired' } }),
    element(FormElementType.ShortText, { fieldId: 'p5', page: 5, label: { en: 'Other page' } }),
  ]

  it('shows the page questions in order, without retired ones', () => {
    const wrapper = mount(ConfiguredQuestionList, {
      props: { elements, page: 4 },
      global: { plugins: [ElementPlus] },
    })
    expect(wrapper.findAll('label').map((label) => label.text())).toEqual(['First', 'Second'])
  })

  it('writes an answer under the field id and keeps the others', async () => {
    const wrapper = mount(ConfiguredQuestionList, {
      props: { elements, page: 4, modelValue: { b: 'kept' } },
      global: { plugins: [ElementPlus] },
    })
    await wrapper.findAll('input')[0].setValue('new')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([{ b: 'kept', a: 'new' }])
  })

  /** Mounts the list with its answers bound, as the wizard and the preview do. */
  const mountBound = (type: FormElementType, value: unknown) => {
    const answers = ref<Record<string, unknown>>({ q: value, 'q.specify': 'Something else', b: 'kept' })
    const wrapper = mount(
      defineComponent({
        setup: () => () =>
          h(ConfiguredQuestionList, {
            elements: [element(type, { fieldId: 'q', options })],
            page: 4,
            modelValue: answers.value,
            'onUpdate:modelValue': (next: Record<string, unknown>) => (answers.value = next),
          }),
      }),
      { global: { plugins: [ElementPlus] } },
    )
    return { wrapper, answers }
  }

  it('keeps the new choice and drops the "please specify" text when "Other" is left', async () => {
    const { wrapper, answers } = mountBound(FormElementType.SingleChoice, 'other')
    await wrapper.findAll('input[type="radio"]')[0].setValue(true)
    expect(answers.value).toEqual({ q: 'yes', b: 'kept' })
  })

  it('does the same when "Other" is unticked in a multiple choice', async () => {
    const { wrapper, answers } = mountBound(FormElementType.MultipleChoice, ['yes', 'other'])
    await wrapper.findAll('input[type="checkbox"]')[1].setValue(false)
    expect(answers.value).toEqual({ q: ['yes'], b: 'kept' })
  })

  it('keeps the text while "Other" stays ticked', async () => {
    const { wrapper, answers } = mountBound(FormElementType.MultipleChoice, ['other'])
    await wrapper.findAll('input[type="checkbox"]')[0].setValue(true)
    expect(answers.value).toEqual({ q: ['other', 'yes'], 'q.specify': 'Something else', b: 'kept' })
  })

  it('marks an emptied text in red at once, but not the moment "Other" is chosen', async () => {
    const { wrapper, answers } = mountBound(FormElementType.SingleChoice, 'other')
    const hasError = () => wrapper.find('[data-testid="configured-question-error"]').exists()
    const text = () => wrapper.get('input[data-testid="configured-question-specify"]')

    await text().setValue('')
    expect(hasError()).toBe(true)
    await text().setValue('Something new')
    expect(hasError()).toBe(false)

    await wrapper.findAll('input[type="radio"]')[0].setValue(true)
    await wrapper.findAll('input[type="radio"]')[1].setValue(true)
    expect(answers.value).toEqual({ q: 'other', b: 'kept' })
    expect(hasError()).toBe(false)
  })
})

describe('help text "?" (FDPG-24)', () => {
  const toggle = '[data-testid="configured-question-help-toggle"]'

  it('shows no "?" when the help text is empty', () => {
    expect(
      mountQuestion({ element: element(FormElementType.ShortText) })
        .find(toggle)
        .exists(),
    ).toBe(false)
    expect(
      mountQuestion({ element: element(FormElementType.ShortText, { help: { de: ' ', en: '' } }) })
        .find(toggle)
        .exists(),
    ).toBe(false)
  })

  it('shows the other language when the screen language has no help text', () => {
    const wrapper = mountQuestion({ element: element(FormElementType.ShortText, { help: { de: 'Nur Deutsch' } }) })
    expect(wrapper.find(toggle).exists()).toBe(true)
    expect(wrapper.find('[data-testid="configured-question-help"]').text()).toBe('Nur Deutsch')
  })

  it('is a button that opens and closes the help text and tells screen readers its state', async () => {
    const wrapper = mountQuestion({
      element: element(FormElementType.ShortText, { help: { en: 'Count adults only.' } }),
    })
    const button = wrapper.find(toggle)
    const help = wrapper.find('[data-testid="configured-question-help"]')
    // A native button: click, tap, Enter and Space all fire its click.
    expect(button.element.tagName).toBe('BUTTON')
    expect(button.attributes('type')).toBe('button')
    expect(button.attributes('aria-controls')).toBe(help.attributes('id'))
    expect(button.attributes('aria-label')).toBe('proposal.configuredForm_help')
    expect(button.attributes('aria-expanded')).toBe('false')
    expect(help.isVisible()).toBe(false)

    await button.trigger('click')
    expect(button.attributes('aria-expanded')).toBe('true')
    expect(help.isVisible()).toBe(true)

    await button.trigger('click')
    expect(help.isVisible()).toBe(false)
  })
})

describe('headings and information texts (FDPG-12)', () => {
  const mountText = (overrides: Partial<IFormElement>) =>
    mount(ConfiguredTextElement, { props: { element: element(FormElementType.Info, overrides) } })

  it('renders a heading from its label', () => {
    const wrapper = mountText({ type: FormElementType.Heading, label: { de: 'Kohorte', en: 'Cohort' } })
    expect(wrapper.find('h4').text()).toBe('Cohort')
  })

  it('renders an information text with its line breaks and an optional title', () => {
    const wrapper = mountText({ label: { en: 'Please note' }, text: { en: 'Line one\nLine two' } })
    expect(wrapper.attributes('role')).toBe('note')
    expect(wrapper.find('strong').text()).toBe('Please note')
    expect(wrapper.find('p').element.textContent).toBe('Line one\nLine two')

    expect(
      mountText({ label: {}, text: { en: 'No title' } })
        .find('strong')
        .exists(),
    ).toBe(false)
  })

  it('shows the German text when the screen is German', () => {
    locale.value = 'de'
    expect(
      mountText({ text: { de: 'Bitte beachten', en: 'Please note' } })
        .find('p')
        .text(),
    ).toBe('Bitte beachten')
    locale.value = 'en'
  })

  it('shows markup as plain text, never as HTML', () => {
    const wrapper = mountText({ text: { en: '<img src=x onerror=alert(1)><b>bold</b>' } })
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.find('p').text()).toBe('<img src=x onerror=alert(1)><b>bold</b>')
  })

  it('sits between the questions in its order and takes no answer', () => {
    const wrapper = mount(ConfiguredQuestionList, {
      props: {
        page: 4,
        elements: [
          element(FormElementType.ShortText, { fieldId: 'q', order: 2, label: { en: 'Size' } }),
          element(FormElementType.Heading, { fieldId: 'h', order: 0, label: { en: 'Cohort' } }),
          element(FormElementType.Info, { fieldId: 'i', order: 1, label: {}, text: { en: 'Note' } }),
        ],
      },
      global: { plugins: [ElementPlus] },
    })
    const order = wrapper
      .findAll('[data-testid^="configured-"]')
      .map((node) => node.attributes('data-testid'))
      .filter((id) => /^configured-(heading|info|question)-[a-z]$/.test(id!))
    expect(order).toEqual(['configured-heading-h', 'configured-info-i', 'configured-question-q'])
    expect(wrapper.findAll('input')).toHaveLength(1)
  })
})

describe('info texts of the "Type of use" options (FDPG-7)', () => {
  const typeOfUse = (helpOfFirst?: { de?: string; en?: string }) =>
    element(FormElementType.MultipleChoice, {
      basicField: 'typeOfUse',
      page: 5,
      options: [
        { optionId: 'platform', label: { de: 'Plattform', en: 'Platform' }, help: helpOfFirst },
        { optionId: 'extract', label: { de: 'Auszug', en: 'Extract' } },
      ],
    })
  const toggleOf = (optionId: string) => `[data-testid="configured-question-option-help-toggle-${optionId}"]`
  const helpOf = (optionId: string) => `[data-testid="configured-question-option-help-${optionId}"]`

  beforeEach(() => {
    locale.value = 'en'
    document.body.innerHTML = ''
  })

  it('shows a "?" only next to an option with an info text', () => {
    const wrapper = mountQuestion({ element: typeOfUse({ en: 'Analyse on the server.' }), modelValue: [] })
    expect(wrapper.find(toggleOf('platform')).exists()).toBe(true)
    expect(wrapper.find(toggleOf('extract')).exists()).toBe(false)
  })

  it('shows no "?" for an info text blank in both languages, or for an option stored before info texts existed', () => {
    expect(mountQuestion({ element: typeOfUse({ de: ' ', en: '' }), modelValue: [] }).find(toggleOf('platform')).exists()).toBe(
      false,
    )
    expect(mountQuestion({ element: typeOfUse(undefined), modelValue: [] }).find(toggleOf('platform')).exists()).toBe(
      false,
    )
  })

  it('shows the screen language, or the other one when the screen language has none', () => {
    locale.value = 'de'
    const german = mountQuestion({ element: typeOfUse({ de: 'Auf dem Server', en: 'On the server' }), modelValue: [] })
    expect(german.find(helpOf('platform')).text()).toBe('Auf dem Server')

    locale.value = 'en'
    const onlyGerman = mountQuestion({ element: typeOfUse({ de: 'Nur Deutsch' }), modelValue: [] })
    expect(onlyGerman.find(helpOf('platform')).text()).toBe('Nur Deutsch')
  })

  it('opens and closes with a native button that tells screen readers its state, without ticking the option', async () => {
    const wrapper = mountQuestion({ element: typeOfUse({ en: 'On the server' }), modelValue: [] })
    const button = wrapper.find(toggleOf('platform'))
    const help = wrapper.find(helpOf('platform'))
    expect(button.element.tagName).toBe('BUTTON')
    expect(button.attributes('type')).toBe('button')
    expect(button.attributes('aria-controls')).toBe(help.attributes('id'))
    expect(button.attributes('aria-label')).toBe('proposal.configuredForm_help')
    expect(button.attributes('aria-expanded')).toBe('false')
    expect(help.isVisible()).toBe(false)

    await button.trigger('click')
    expect(button.attributes('aria-expanded')).toBe('true')
    expect(help.isVisible()).toBe(true)
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()

    await button.trigger('click')
    expect(help.isVisible()).toBe(false)
  })

  it('keeps the checkboxes working next to the "?"', async () => {
    const wrapper = mountQuestion({ element: typeOfUse({ en: 'On the server' }), modelValue: [] })
    const boxes = wrapper.findAll('input[type="checkbox"]')
    expect(boxes).toHaveLength(2)
    await boxes[0].setValue(true)
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([['platform']])
  })

  it('offers the "?" in the read-only preview too', async () => {
    const wrapper = mountQuestion({ element: typeOfUse({ en: 'On the server' }), modelValue: [], readOnly: true })
    const button = wrapper.find(toggleOf('platform'))
    expect(button.attributes('disabled')).toBeUndefined()
    await button.trigger('click')
    expect(wrapper.find(helpOf('platform')).isVisible()).toBe(true)
  })

  it('shows the "?" next to radio buttons as well', () => {
    const single = element(FormElementType.SingleChoice, {
      options: [{ optionId: 'a', label: { en: 'A' }, help: { en: 'About A' } }, { optionId: 'b', label: { en: 'B' } }],
    })
    const wrapper = mountQuestion({ element: single })
    expect(wrapper.findAll('input[type="radio"]')).toHaveLength(2)
    expect(wrapper.find(toggleOf('a')).exists()).toBe(true)
  })
})
