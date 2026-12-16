import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { ref } from 'vue'
import ConfiguredFormPreview from '@/components/configured-form/ConfiguredFormPreview.vue'
import { VariableMethod } from '@/types/data-source-config.types'
import {
  BasicFieldRequired,
  BasicFieldSwitch,
  FormElementType,
  type IBasicField,
  type IFormElement,
  WizardPage,
} from '@/types/form-definition.types'

vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({ t: (key: string) => key, locale: ref('en') })),
}))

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

const form = {
  basicFields: [
    { key: 'projectTitle', enabled: true, required: true },
    { key: 'keywords', enabled: false, required: false },
  ],
  elements: [
    { fieldId: 'q4', page: 4, order: 0, type: FormElementType.ShortText, label: { en: 'Cohort size' } },
    { fieldId: 'q6', page: 6, order: 0, type: FormElementType.Date, label: { en: 'Start' } },
  ],
}

const mountPreview = () =>
  mount(ConfiguredFormPreview, { props: { form, catalogue }, global: { plugins: [ElementPlus] } })

describe('ConfiguredFormPreview.vue (FDPG-17)', () => {
  it('opens on page 3 and offers pages 3 to 8', () => {
    const wrapper = mountPreview()
    expect(wrapper.findAll('.el-radio-button')).toHaveLength(6)
    expect(wrapper.find('[data-testid="configured-form-preview-page-3"]').exists()).toBe(true)
  })

  it("shows a page's questions", async () => {
    const wrapper = mountPreview()
    await wrapper.findAll('.el-radio-button input')[1].setValue(true)
    expect(wrapper.text()).toContain('Cohort size')
  })

  it('shows the basic fields above the questions and marks the ones switched off as not asked', async () => {
    const wrapper = mountPreview()
    await wrapper.findAll('.el-radio-button input')[3].setValue(true)
    const title = wrapper.find('[data-testid="configured-form-preview-basic-projectTitle"]')
    const keywords = wrapper.find('[data-testid="configured-form-preview-basic-keywords"]')
    expect(title.text()).toContain('*')
    expect(keywords.classes()).toContain('is-off')
    expect(keywords.text()).toContain('proposal.configuredForm_notAsked')
    expect(wrapper.text()).toContain('Start')
  })

  it('asks "Type of use" once, as a question with the data source\'s own options (FDPG-7)', async () => {
    const typeOfUse: IBasicField = {
      key: 'typeOfUse',
      d2: '1.1',
      page: WizardPage.DataUsage,
      switch: BasicFieldSwitch.AlwaysOn,
      required: BasicFieldRequired.Always,
    }
    const row = { key: 'typeOfUse', enabled: true, required: true }
    const question: IFormElement = {
      fieldId: 'use',
      basicField: 'typeOfUse',
      page: 5,
      order: 0,
      type: FormElementType.MultipleChoice,
      label: { de: 'Art der Nutzung', en: 'Type of use' },
      required: true,
      options: [
        { optionId: 'o1', label: { en: 'Platform' } },
        { optionId: 'o2', label: { en: 'Extract' } },
      ],
    }
    const openPage5 = async (elements: IFormElement[]) => {
      const wrapper = mount(ConfiguredFormPreview, {
        props: { form: { basicFields: [row], elements }, catalogue: [typeOfUse] },
        global: { plugins: [ElementPlus] },
      })
      await wrapper.findAll('.el-radio-button input')[2].setValue(true)
      return wrapper
    }
    const basicRow = '[data-testid="configured-form-preview-basic-typeOfUse"]'

    const asked = await openPage5([question])
    expect(asked.find(basicRow).exists()).toBe(false)
    expect(asked.findAll('input[type="checkbox"]')).toHaveLength(2)

    // A version released before the question existed still names the basic field.
    expect((await openPage5([])).find(basicRow).exists()).toBe(true)
  })

  it('says when a page has nothing to ask', async () => {
    const wrapper = mountPreview()
    await wrapper.findAll('.el-radio-button input')[2].setValue(true)
    expect(wrapper.text()).toContain('proposal.configuredForm_emptyPage')
  })

  describe("page 3's free-text field", () => {
    it('is shown read-only, so page 3 is never an empty page', () => {
      const wrapper = mountPreview()
      expect(wrapper.find('[data-testid="variable-free-text"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="variable-free-text-input"]').attributes('disabled')).toBeDefined()
      expect(wrapper.text()).not.toContain('proposal.configuredForm_emptyPage')
    })

    it('shows the description and the required mark of a Method C data source', () => {
      const wrapper = mount(ConfiguredFormPreview, {
        props: {
          form: { ...form, variables: { methodCDescription: { en: 'Name the measurements you need' } } },
          catalogue,
          variableMethod: VariableMethod.C,
        },
        global: { plugins: [ElementPlus] },
      })

      expect(wrapper.find('[data-testid="variable-free-text-description"]').text()).toBe(
        'Name the measurements you need',
      )
      expect(wrapper.find('[data-testid="variable-free-text"]').text()).toContain('proposal.variables_freeTextLabelC')
    })

    it("stands before the data source's own questions, as in the wizard", () => {
      const own = { fieldId: 'own', page: 3, order: 0, type: FormElementType.ShortText, label: { en: 'Own' } }
      const wrapper = mount(ConfiguredFormPreview, {
        props: { form: { ...form, elements: [own as never] }, catalogue },
        global: { plugins: [ElementPlus] },
      })
      const order = wrapper
        .findAll('[data-testid="variable-free-text"], [data-testid="configured-question-own"]')
        .map((node) => node.attributes('data-testid'))
      expect(order).toEqual(['variable-free-text', 'configured-question-own'])
    })

    it('stands on page 3 and nowhere else', async () => {
      const wrapper = mountPreview()
      await wrapper.findAll('.el-radio-button input')[1].setValue(true)
      expect(wrapper.find('[data-testid="variable-free-text"]').exists()).toBe(false)
    })
  })
})
