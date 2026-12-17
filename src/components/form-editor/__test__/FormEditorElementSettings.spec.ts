import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { reactive, ref } from 'vue'
import FormEditorElementSettings from '@/components/form-editor/FormEditorElementSettings.vue'
import FormEditorBasicFields from '@/components/form-editor/FormEditorBasicFields.vue'
import {
  BasicFieldRequired,
  BasicFieldSwitch,
  FormElementType,
  type IBasicField,
  type IFormElement,
} from '@/types/form-definition.types'

vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({
    t: (key: string, values?: Record<string, unknown>) => key + (values ? JSON.stringify(values) : ''),
    locale: ref('en'),
  })),
}))

const choice = (fieldId: string, page: number): IFormElement => ({
  fieldId,
  page,
  order: 0,
  type: FormElementType.SingleChoice,
  label: { de: `Frage ${fieldId}`, en: `Question ${fieldId}` },
  options: [
    { optionId: `${fieldId}-a`, label: { de: 'A', en: 'A' } },
    { optionId: `${fieldId}-b`, label: { de: 'B', en: 'B' } },
  ],
})

const mountSettings = (element: IFormElement, elements: IFormElement[], released = false) =>
  mount(FormEditorElementSettings, {
    props: { element, elements, released },
    global: { plugins: [ElementPlus] },
    attachTo: document.body,
  })

describe('FormEditorElementSettings.vue (FDPG-13)', () => {
  it('offers the fields of each type: help and example for text, the text of an information text, options for choices', () => {
    const text = reactive<IFormElement>({ page: 5, order: 0, type: FormElementType.LongText, label: {} })
    let wrapper = mountSettings(text, [text])
    expect(wrapper.find('[data-testid="form-editor-help-de"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="form-editor-example-en"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="form-editor-required"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="form-editor-option-add"]').exists()).toBe(false)
    wrapper.unmount()

    const info = reactive<IFormElement>({ page: 5, order: 0, type: FormElementType.Info, label: {}, text: {} })
    wrapper = mountSettings(info, [info])
    expect(wrapper.find('[data-testid="form-editor-text-de"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="form-editor-help-de"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="form-editor-required"]').exists()).toBe(false)
    wrapper.unmount()

    const heading = reactive<IFormElement>({ page: 5, order: 0, type: FormElementType.Heading, label: {} })
    wrapper = mountSettings(heading, [heading])
    expect(wrapper.find('[data-testid="form-editor-followup"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('changes nothing in the element when it only shows its settings', () => {
    const element = reactive<IFormElement>({
      fieldId: 'f',
      page: 5,
      order: 0,
      type: FormElementType.ShortText,
      label: { de: 'Wozu?', en: 'Why?' },
    })
    const before = JSON.stringify(element)
    const wrapper = mountSettings(element, [element], true)
    expect(JSON.stringify(element)).toBe(before)
    expect('help' in element).toBe(false)
    expect('example' in element).toBe(false)
    wrapper.unmount()
  })

  it('shows the fixed parts of "Type of use" and offers only its options and help text', async () => {
    const element = reactive<IFormElement>({
      ...choice('tou', 5),
      type: FormElementType.MultipleChoice,
      basicField: 'typeOfUse',
      label: { de: 'Art der Nutzung', en: 'Type of use' },
      required: true,
    })
    const later = reactive<IFormElement>({ page: 6, order: 0, type: FormElementType.ShortText, label: {} })
    const wrapper = mountSettings(element, [element, later], true)
    expect(wrapper.find('[data-testid="form-editor-fixed"]').text()).toContain('Type of use')
    expect(wrapper.find('[data-testid="form-editor-fixed"]').text()).toContain('admin.formEditor_typeOfUseFixed')
    expect(wrapper.find('[data-testid="form-editor-label-de"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="form-editor-page"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="form-editor-required"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="form-editor-followup"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="form-editor-move-up"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="form-editor-remove"]').exists()).toBe(false)

    await wrapper.find('[data-testid="form-editor-help-en"]').setValue('What the data will be used for')
    await wrapper.find('[data-testid="form-editor-option-add"]').trigger('click')
    expect(element.help).toEqual({ en: 'What the data will be used for' })
    expect(element.options).toHaveLength(3)
    wrapper.unmount()
  })

  it('offers an info text in both languages for each "Type of use" option and writes it into the option (FDPG-7)', async () => {
    const element = reactive<IFormElement>({
      ...choice('tou', 5),
      type: FormElementType.MultipleChoice,
      basicField: 'typeOfUse',
      required: true,
    })
    const wrapper = mountSettings(element, [element], true)
    expect(wrapper.find('[data-testid="form-editor-option-help-hint"]').text()).toBe('admin.formEditor_optionHelpHint')
    const help = wrapper.find('[data-testid="form-editor-option-help-1-de"]')
    expect(help.attributes('aria-label')).toContain('admin.formEditor_optionHelp')
    expect(help.attributes('placeholder')).toContain('admin.formEditor_optionHelpPlaceholder')
    expect(element.options?.some((option) => 'help' in option)).toBe(false)

    await help.setValue('Hilfe zu B')
    await wrapper.find('[data-testid="form-editor-option-help-1-en"]').setValue('Help for B')
    expect(element.options?.[1].help).toEqual({ de: 'Hilfe zu B', en: 'Help for B' })
    expect('help' in element.options![0]).toBe(false)
    wrapper.unmount()
  })

  it('shows a stored option info text and keeps it when "+ text" moves to another option (FDPG-7)', async () => {
    const element = reactive<IFormElement>({
      ...choice('tou', 5),
      type: FormElementType.MultipleChoice,
      basicField: 'typeOfUse',
    })
    element.options![0].help = { de: 'Alt', en: 'Old' }
    element.options![0].specify = true
    const wrapper = mountSettings(element, [element])
    expect((wrapper.find('[data-testid="form-editor-option-help-0-en"]').element as HTMLTextAreaElement).value).toBe(
      'Old',
    )
    await wrapper.find('[data-testid="form-editor-option-specify-1"] input').setValue(true)
    expect(element.options?.map((option) => !!option.specify)).toEqual([false, true])
    expect(element.options?.[0]).toEqual({ optionId: 'tou-a', label: { de: 'A', en: 'A' }, help: { de: 'Alt', en: 'Old' } })
    wrapper.unmount()
  })

  it('offers no option info text for another choice question (FDPG-7)', () => {
    const element = reactive(choice('q', 5))
    const wrapper = mountSettings(element, [element])
    expect(wrapper.find('[data-testid="form-editor-option-help-0-de"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="form-editor-option-help-hint"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('writes the texts into the element', async () => {
    const element = reactive<IFormElement>({ page: 5, order: 0, type: FormElementType.ShortText, label: {} })
    const wrapper = mountSettings(element, [element])
    await wrapper.find('[data-testid="form-editor-label-de"]').setValue('Wozu?')
    await wrapper.find('[data-testid="form-editor-help-en"]').setValue('Explain')
    expect(element.label.de).toBe('Wozu?')
    expect(element.help).toEqual({ en: 'Explain' })
    wrapper.unmount()
  })

  it('keeps "+ text" on one option per question and adds and removes options', async () => {
    const element = reactive(choice('q', 5))
    const wrapper = mountSettings(element, [element])
    await wrapper.find('[data-testid="form-editor-option-specify-0"] input').setValue(true)
    await wrapper.find('[data-testid="form-editor-option-specify-1"] input').setValue(true)
    expect(element.options?.map((option) => !!option.specify)).toEqual([false, true])
    expect(element.options?.map((option) => option.optionId)).toEqual(['q-a', 'q-b'])

    await wrapper.find('[data-testid="form-editor-option-add"]').trigger('click')
    expect(element.options).toHaveLength(3)
    wrapper.unmount()
  })

  it('removes a removed option from the follow-up rules that name it', async () => {
    const trigger = reactive(choice('t', 5))
    const follower = reactive<IFormElement>({
      fieldId: 'f',
      page: 6,
      order: 0,
      type: FormElementType.ShortText,
      label: { en: 'Follow' },
      condition: { fieldId: 't', optionIds: ['t-a', 't-b'] },
    })
    const wrapper = mountSettings(trigger, [trigger, follower])
    expect(wrapper.find('[data-testid="form-editor-followup-trigger"]').exists()).toBe(true)
    await wrapper.find('[data-testid="form-editor-option-0"] button').trigger('click')
    expect(trigger.options?.map((option) => option.optionId)).toEqual(['t-b'])
    expect(follower.condition?.optionIds).toEqual(['t-b'])
    wrapper.unmount()
  })

  it('sets a follow-up rule on a question after a choice question, and clears it', async () => {
    const trigger = reactive(choice('t', 5))
    const element = reactive<IFormElement>({
      fieldId: 'x',
      page: 6,
      order: 0,
      type: FormElementType.ShortText,
      label: { en: 'Later' },
    })
    const wrapper = mountSettings(element, [trigger, element])
    const followUp = () =>
      wrapper
        .findAllComponents({ name: 'ElSelect' })
        .find((select) => select.attributes('data-testid') === 'form-editor-followup')!
    const offered = followUp()
      .findAllComponents({ name: 'ElOption' })
      .map((option) => option.props('value'))
    expect(offered).toEqual(['t'])
    followUp().vm.$emit('update:modelValue', 't')
    await wrapper.vm.$nextTick()
    expect(element.condition).toEqual({ fieldId: 't', optionIds: [] })
    expect(wrapper.find('[data-testid="form-editor-followup-options"]').exists()).toBe(true)
    followUp().vm.$emit('update:modelValue', '')
    expect(element.condition).toBeUndefined()
    wrapper.unmount()
  })

  it('names the removal by whether a released version holds the question, and passes the actions on', async () => {
    const element = reactive(choice('q', 5))
    const wrapper = mountSettings(element, [element], true)
    expect(wrapper.find('[data-testid="form-editor-remove"]').text()).toBe('admin.formEditor_retire')
    await wrapper.find('[data-testid="form-editor-remove"]').trigger('click')
    await wrapper.find('[data-testid="form-editor-move-up"]').trigger('click')
    await wrapper.find('[data-testid="form-editor-move-down"]').trigger('click')
    expect(wrapper.emitted('remove')).toHaveLength(1)
    expect(wrapper.emitted('move')).toEqual([[-1], [1]])
    wrapper.unmount()
  })
})

describe('FormEditorBasicFields.vue (FDPG-13)', () => {
  const catalogue: IBasicField[] = [
    { key: 'projectTitle', d2: '1.2', page: 6, switch: BasicFieldSwitch.AlwaysOn, required: BasicFieldRequired.Always },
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
    {
      key: 'personalDetails',
      d2: '1.3',
      page: 7,
      switch: BasicFieldSwitch.AlwaysOn,
      required: BasicFieldRequired.Always,
    },
  ]
  const rows = [
    { key: 'projectTitle', enabled: true, required: true },
    { key: 'desiredStartTime', enabled: true, required: false },
    { key: 'projectFunding', enabled: true, required: true },
    { key: 'fundingReferenceNumber', enabled: true, required: true },
    { key: 'personalDetails', enabled: true, required: true },
  ]
  const mountRows = (readOnly = false) =>
    mount(FormEditorBasicFields, {
      props: { catalogue, rows, page: 6, readOnly },
      global: { plugins: [ElementPlus] },
    })

  it("shows the page's basic fields with what the catalogue allows", () => {
    const wrapper = mountRows()
    expect(wrapper.findAll('li')).toHaveLength(4)
    expect(wrapper.find('[data-testid="form-editor-basic-switch-projectTitle"]').classes()).toContain('is-disabled')
    expect(wrapper.find('[data-testid="form-editor-basic-required-desiredStartTime"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="form-editor-basic-desiredStartTime"]').text()).toContain(
      'admin.formEditor_neverRequired',
    )
    expect(wrapper.find('[data-testid="form-editor-basic-fundingReferenceNumber"]').text()).toContain(
      'admin.formEditor_withParent',
    )
    expect(wrapper.text()).toContain('proposal.projectFunding')
    expect(wrapper.text()).not.toContain('admin.releases_basicField_')
  })

  it('switching the funding question off takes "Required" off it and switches the reference number off', async () => {
    const wrapper = mountRows()
    await wrapper.find('[data-testid="form-editor-basic-switch-projectFunding"]').trigger('click')
    const [[emitted]] = wrapper.emitted('update:rows') as [[typeof rows]]
    expect(emitted).toContainEqual({ key: 'projectFunding', enabled: false, required: false })
    expect(emitted).toContainEqual({ key: 'fundingReferenceNumber', enabled: false, required: false })
  })

  it('leaves out a basic field the form asks as a question', () => {
    const wrapper = mount(FormEditorBasicFields, {
      props: { catalogue, rows, page: 6, asQuestions: new Set(['desiredStartTime']) },
      global: { plugins: [ElementPlus] },
    })
    expect(wrapper.findAll('li')).toHaveLength(3)
    expect(wrapper.find('[data-testid="form-editor-basic-desiredStartTime"]').exists()).toBe(false)
  })

  it('names the fields added later as researchers see them; they can be switched off and are never required (FDPG-7)', async () => {
    const added: IBasicField[] = [
      { key: 'projectAbbreviation', d2: '1.2', page: 6, switch: BasicFieldSwitch.OnOff, required: BasicFieldRequired.Never },
      { key: 'projectDuration', d2: '1.2', page: 6, switch: BasicFieldSwitch.OnOff, required: BasicFieldRequired.Never },
    ]
    const wrapper = mount(FormEditorBasicFields, {
      props: {
        catalogue: added,
        rows: [
          { key: 'projectAbbreviation', enabled: true, required: false },
          { key: 'projectDuration', enabled: true, required: false },
        ],
        page: 6,
      },
      global: { plugins: [ElementPlus] },
    })
    expect(wrapper.find('[data-testid="form-editor-basic-projectAbbreviation"]').text()).toContain(
      'proposal.projectAbbreviation',
    )
    expect(wrapper.find('[data-testid="form-editor-basic-projectDuration"]').text()).toContain('proposal.projectDuration')
    expect(wrapper.text()).not.toContain('admin.releases_basicField_projectAbbreviation')
    expect(wrapper.find('[data-testid="form-editor-basic-required-projectAbbreviation"]').exists()).toBe(false)
    await wrapper.find('[data-testid="form-editor-basic-switch-projectAbbreviation"]').trigger('click')
    const [[emitted]] = wrapper.emitted('update:rows') as [[unknown[]]]
    expect(emitted).toContainEqual({ key: 'projectAbbreviation', enabled: false, required: false })
  })

  it('changes nothing when read only', async () => {
    const wrapper = mountRows(true)
    await wrapper.find('[data-testid="form-editor-basic-switch-projectFunding"]').trigger('click')
    expect(wrapper.emitted('update:rows')).toBeUndefined()
  })
})
