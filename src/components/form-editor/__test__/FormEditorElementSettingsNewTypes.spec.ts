import { describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { reactive, ref } from 'vue'
import FormEditorElementSettings from '@/components/form-editor/FormEditorElementSettings.vue'
import { ElementWidth, FormElementType, type IFormElement, TextEmphasis } from '@/types/form-definition.types'

vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({ t: (key: string) => key, locale: ref('en') })),
}))

const element = (fieldId: string, type: FormElementType, overrides: Partial<IFormElement> = {}): IFormElement =>
  reactive<IFormElement>({ fieldId, page: 4, order: 0, type, label: { de: fieldId, en: fieldId }, ...overrides })

/** Quill needs a real browser; the stub stands for the guide's text editor. */
/** A child component found by its test id; the string selector types it only as `WrapperLike`. */
const component = (wrapper: VueWrapper, testId: string) =>
  wrapper.findComponent(`[data-testid="${testId}"]`) as VueWrapper

const mountSettings = (selected: IFormElement, elements: IFormElement[]) =>
  mount(FormEditorElementSettings, {
    props: { element: selected, elements, released: false },
    global: {
      plugins: [ElementPlus],
      stubs: { FdpgTextEditor: { props: ['modelValue'], template: '<div class="stub-editor" />' } },
    },
    attachTo: document.body,
  })

describe('FormEditorElementSettings.vue: the FDPG-10 types', () => {
  it('offers a format for a short text and stores none for "any text"', async () => {
    const short = element('s', FormElementType.ShortText)
    const wrapper = mountSettings(short, [short])
    const select = component(wrapper, 'form-editor-format')
    select.vm.$emit('update:modelValue', 'URL')
    expect(short.format).toBe('URL')
    select.vm.$emit('update:modelValue', '')
    expect(short).not.toHaveProperty('format')
    const long = element('l', FormElementType.LongText)
    expect(mountSettings(long, [long]).find('[data-testid="form-editor-format-item"]').exists()).toBe(false)
  })

  it('edits the suggestions of a list without "+ text", and says what they are', () => {
    const list = element('l', FormElementType.SuggestList, { options: [{ label: {} }, { label: {} }] })
    const wrapper = mountSettings(list, [list])
    expect(wrapper.find('[data-testid="form-editor-option-0"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="form-editor-option-specify-0"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="form-editor-suggestions-hint"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('admin.formEditor_suggestions')
  })

  it('offers the width where it fits and stores full width as nothing', () => {
    const range = element('r', FormElementType.DateRange)
    const wrapper = mountSettings(range, [range])
    const width = component(wrapper, 'form-editor-width')
    width.vm.$emit('update:modelValue', ElementWidth.Medium)
    expect(range.width).toBe('MEDIUM')
    width.vm.$emit('update:modelValue', ElementWidth.Full)
    expect(range).not.toHaveProperty('width')
    const long = element('l', FormElementType.LongText)
    expect(mountSettings(long, [long]).find('[data-testid="form-editor-width"]').exists()).toBe(false)
  })

  it('offers the emphasis for information and formatted texts, with the formatted text in the guide editor', () => {
    const formatted = element('f', FormElementType.FormattedText, { text: {} })
    const wrapper = mountSettings(formatted, [formatted])
    expect(wrapper.findAll('.stub-editor')).toHaveLength(2)
    expect(wrapper.find('[data-testid="form-editor-help-de"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="form-editor-required"]').exists()).toBe(false)
    component(wrapper, 'form-editor-emphasis').vm.$emit('update:modelValue', TextEmphasis.Important)
    expect(formatted.emphasis).toBe('IMPORTANT')
    component(wrapper, 'form-editor-emphasis').vm.$emit('update:modelValue', TextEmphasis.Note)
    expect(formatted).not.toHaveProperty('emphasis')
  })

  it('lets a question join a saved group of its page and moves it into the group', () => {
    const group = element('g', FormElementType.Group)
    const between = element('b', FormElementType.ShortText)
    const question = element('q', FormElementType.SuggestList, { options: [] })
    const elements = reactive([group, between, question])
    const wrapper = mountSettings(elements[2], elements)
    component(wrapper, 'form-editor-group').vm.$emit('update:modelValue', 'g')
    expect(elements[2].groupId).toBeUndefined()
    expect(elements.map((item) => item.fieldId)).toEqual(['g', 'q', 'b'])
    expect(elements[1].groupId).toBe('g')
  })

  it('shows a group its hint and no follow-up rule, group choice or "Required"', () => {
    const group = element('g', FormElementType.Group)
    const other = element('g2', FormElementType.Group)
    const wrapper = mountSettings(group, [group, other])
    expect(wrapper.find('[data-testid="form-editor-group-hint"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="form-editor-followup"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="form-editor-group"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="form-editor-required"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('admin.formEditor_groupTitle')
  })
})
