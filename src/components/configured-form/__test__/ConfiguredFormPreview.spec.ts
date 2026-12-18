import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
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

const { getCurrent } = vi.hoisted(() => ({ getCurrent: vi.fn() }))
vi.mock('@/services/guide/guide.service', () => ({
  GuideService: vi.fn().mockImplementation(() => ({ getCurrent })),
}))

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
  beforeEach(() => {
    getCurrent.mockReset()
  })

  it('opens on page 3 and offers pages 2 to 9', () => {
    const wrapper = mountPreview()
    expect(wrapper.findAll('.el-radio-button').map((button) => button.text().split('.')[0])).toEqual([
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
      '9',
    ])
    expect(wrapper.find('[data-testid="configured-form-preview-page-3"]').exists()).toBe(true)
    // The guide is read only when page 2 or 9 is opened.
    expect(getCurrent).not.toHaveBeenCalled()
  })

  it("shows a page's questions", async () => {
    const wrapper = mountPreview()
    await wrapper.findAll('.el-radio-button input')[2].setValue(true)
    expect(wrapper.text()).toContain('Cohort size')
  })

  it('shows the basic fields above the questions and marks the ones switched off as not asked', async () => {
    const wrapper = mountPreview()
    await wrapper.findAll('.el-radio-button input')[4].setValue(true)
    const title = wrapper.find('[data-testid="configured-form-preview-basic-projectTitle"]')
    const keywords = wrapper.find('[data-testid="configured-form-preview-basic-keywords"]')
    expect(title.text()).toContain('*')
    expect(keywords.classes()).toContain('is-off')
    expect(keywords.text()).toContain('proposal.configuredForm_notAsked')
    expect(wrapper.text()).toContain('Start')
  })

  it('lists the three fields added later: asked in an older version, "not asked" when switched off (FDPG-7)', async () => {
    const added: IBasicField[] = [
      ...catalogue,
      {
        key: 'projectAbbreviation',
        d2: '1.2',
        page: WizardPage.ProjectDetails,
        switch: BasicFieldSwitch.OnOff,
        required: BasicFieldRequired.Never,
        researcherPage: WizardPage.DataSources,
      },
      {
        key: 'projectDuration',
        d2: '1.2',
        page: WizardPage.ProjectDetails,
        switch: BasicFieldSwitch.OnOff,
        required: BasicFieldRequired.Never,
      },
    ]
    const wrapper = mount(ConfiguredFormPreview, {
      props: {
        // An older version without a row for the abbreviation, and the duration switched off.
        form: {
          ...form,
          basicFields: [...form.basicFields, { key: 'projectDuration', enabled: false, required: false }],
        },
        catalogue: added,
      },
      global: { plugins: [ElementPlus] },
    })
    await wrapper.findAll('.el-radio-button input')[4].setValue(true)
    const abbreviation = wrapper.find('[data-testid="configured-form-preview-basic-projectAbbreviation"]')
    const duration = wrapper.find('[data-testid="configured-form-preview-basic-projectDuration"]')
    expect(abbreviation.text()).toContain('proposal.projectAbbreviation')
    expect(abbreviation.classes()).not.toContain('is-off')
    expect(abbreviation.text()).not.toContain('*')
    expect(duration.text()).toContain('proposal.projectDuration')
    expect(duration.classes()).toContain('is-off')
    expect(duration.text()).toContain('proposal.configuredForm_notAsked')
    // 18 December 2026: researchers find no abbreviation on page 6, so the preview says where it is.
    expect(abbreviation.find('[data-testid="configured-form-preview-filled-on-projectAbbreviation"]').text()).toContain(
      'admin.basicField_filledOnPage',
    )
    expect(duration.find('[data-testid^="configured-form-preview-filled-on"]').exists()).toBe(false)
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
      await wrapper.findAll('.el-radio-button input')[3].setValue(true)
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
    await wrapper.findAll('.el-radio-button input')[3].setValue(true)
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
      await wrapper.findAll('.el-radio-button input')[2].setValue(true)
      expect(wrapper.find('[data-testid="variable-free-text"]').exists()).toBe(false)
    })
  })

  describe('pages 2 and 9, from the released guide (FDPG-6)', () => {
    const guide = {
      version: 3,
      releasedAt: '2026-12-01T10:00:00Z',
      blocks: [{ type: 'TEXT', text: { de: 'Lesen Sie zuerst', en: 'Read this first' } }],
      statements: [{ statementId: 's1', text: { de: '<p>Ich stimme zu</p>', en: '<p>I agree</p>' } }],
    }
    const openPage = async (wrapper: VueWrapper, page: number) => {
      await wrapper.findAll('.el-radio-button input')[page - 2].setValue(true)
      await flushPromises()
    }

    it('shows the released guide page on page 2, read once for both pages', async () => {
      getCurrent.mockResolvedValue(guide)
      const wrapper = mountPreview()
      await openPage(wrapper, 2)
      expect(wrapper.find('[data-testid="guide-page"]').text()).toContain('Read this first')
      await openPage(wrapper, 9)
      await openPage(wrapper, 2)
      expect(getCurrent).toHaveBeenCalledTimes(1)
    })

    it('says so on page 2 while no guide is released', async () => {
      getCurrent.mockResolvedValue(undefined)
      const wrapper = mountPreview()
      await openPage(wrapper, 2)
      expect(wrapper.find('[data-testid="configured-form-preview-no-guide"]').text()).toContain(
        'admin.formPreview_noGuide',
      )
      await openPage(wrapper, 9)
      expect(wrapper.find('[data-testid="final-check-no-statements"]').exists()).toBe(true)
    })

    it('reports a guide that could not be read on both pages', async () => {
      getCurrent.mockRejectedValue(new Error('network'))
      const wrapper = mountPreview()
      await openPage(wrapper, 2)
      expect(wrapper.find('[data-testid="configured-form-preview-guide-error"]').exists()).toBe(true)
      await openPage(wrapper, 9)
      expect(wrapper.find('[data-testid="configured-form-preview-guide-error"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="final-check-page"]').exists()).toBe(true)
    })

    it('shows the statements on page 9; a tick stays in the preview', async () => {
      getCurrent.mockResolvedValue(guide)
      const wrapper = mountPreview()
      await openPage(wrapper, 9)
      expect(wrapper.text()).toContain('admin.formPreview_finalCheckHint')
      const statement = wrapper.find('[data-testid="final-check-statement-s1"]')
      expect(statement.text()).toContain('I agree')
      await statement.find('input[type="checkbox"]').setValue(true)
      expect(statement.find('.el-checkbox').classes()).toContain('is-checked')
      // Nothing but the guide was read, and nothing was written.
      expect(getCurrent).toHaveBeenCalledTimes(1)
    })

    it('lets nothing be ticked when read-only', async () => {
      getCurrent.mockResolvedValue(guide)
      const wrapper = mount(ConfiguredFormPreview, {
        props: { form, catalogue, readOnly: true },
        global: { plugins: [ElementPlus] },
      })
      await openPage(wrapper, 9)
      expect(wrapper.find('[data-testid="final-check-statement-s1"] input').attributes('disabled')).toBeDefined()
    })

    describe("page 9's line for the data source", () => {
      const required = {
        fieldId: 'size',
        page: 4,
        order: 0,
        type: FormElementType.ShortText,
        label: { en: 'Cohort size' },
        required: true,
      }
      const mountWith = (props: Record<string, unknown> = {}) =>
        mount(ConfiguredFormPreview, {
          props: { form: { ...form, elements: [required as never] }, catalogue, dataSourceLabel: 'GeMTeX', ...props },
          global: { plugins: [ElementPlus], stubs: { teleport: true } },
          attachTo: document.body,
        })

      it('names the data source and counts its required questions still empty in the preview', async () => {
        getCurrent.mockResolvedValue(guide)
        const wrapper = mountWith()
        await openPage(wrapper, 9)
        const line = wrapper.find('[data-testid="final-check-part-preview"]')
        expect(line.text()).toContain('GeMTeX')
        expect(line.find('[data-testid="final-check-missing-size"]').exists()).toBe(true)
        wrapper.unmount()
      })

      it('drops a question once it is answered in the preview', async () => {
        getCurrent.mockResolvedValue(guide)
        const wrapper = mountWith()
        await openPage(wrapper, 4)
        await wrapper.find('[data-testid="configured-question-size"] input').setValue('120')
        await openPage(wrapper, 9)
        const line = wrapper.find('[data-testid="final-check-part-preview"]')
        expect(line.text()).toContain('proposal.finalCheck_complete')
        wrapper.unmount()
      })

      it('lists the free text of a Method C data source first, which the preview cannot fill in', async () => {
        getCurrent.mockResolvedValue(guide)
        const wrapper = mountWith({ variableMethod: VariableMethod.C })
        await openPage(wrapper, 9)
        const links = wrapper
          .findAll('[data-testid^="final-check-missing-"]')
          .map((link) => link.attributes('data-testid'))
        expect(links).toEqual(['final-check-missing-variableText', 'final-check-missing-size'])
        wrapper.unmount()
      })

      it("opens the missing answer's page from its link and scrolls to the question", async () => {
        // jsdom does not lay out pages, so it has no scrollIntoView.
        const scrolled: string[] = []
        Element.prototype.scrollIntoView = vi.fn(function (this: Element) {
          scrolled.push(this.id)
        })
        getCurrent.mockResolvedValue(guide)
        const wrapper = mountWith()
        await openPage(wrapper, 9)
        await wrapper.find('[data-testid="final-check-missing-size"]').trigger('click')
        await flushPromises()
        expect(wrapper.find('[data-testid="configured-form-preview-page-4"]').exists()).toBe(true)
        expect(wrapper.text()).toContain('Cohort size')
        expect(scrolled).toEqual(['configured-question-size'])
        wrapper.unmount()
        delete (Element.prototype as Partial<Element>).scrollIntoView
      })
    })
  })
})
