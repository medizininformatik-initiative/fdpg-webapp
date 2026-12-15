import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { ref } from 'vue'
import ConfiguredFormPreview from '@/components/configured-form/ConfiguredFormPreview.vue'
import {
  BasicFieldRequired,
  BasicFieldSwitch,
  FormElementType,
  type IBasicField,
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

  it('says when a page has nothing to ask', async () => {
    const wrapper = mountPreview()
    expect(wrapper.text()).toContain('proposal.configuredForm_emptyPage')
  })
})
