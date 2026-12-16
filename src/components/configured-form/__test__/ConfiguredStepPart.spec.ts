import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { ref } from 'vue'
import ConfiguredStepPart from '@/components/configured-form/ConfiguredStepPart.vue'
import { clearReleasedForms } from '@/components/configured-form/released-forms'
import { CreatPrposalSteps } from '@/types/create-proposal-steps.enum'
import { FormElementType, type IFormDefinition, type IFormElement } from '@/types/form-definition.types'
import type { IProposal } from '@/types/proposal.types'
import { isElementVisible, missingAnswersOfPage, WIZARD_PAGE_OF_STEP } from '@/utils/configured-form'

vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({
    t: (key: string, values?: Record<string, unknown>) => (values ? `${key} ${JSON.stringify(values)}` : key),
    locale: ref('en'),
  })),
}))

const getVersion = vi.fn()
vi.mock('@/services/form-definition/form-definition.service', () => ({
  FormDefinitionService: vi.fn().mockImplementation(() => ({ getVersion })),
}))

const loadOne = vi.fn()
vi.mock('@/stores/offered-data-sources/offered-data-sources.store', () => ({
  useOfferedDataSourcesStore: () => ({ configuredByKey: { GEMTEX: { shortName: 'GeMTeX' } }, loadOne }),
}))

const AIM = '11111111-1111-4111-8111-111111111111'
const NOTE = '22222222-2222-4222-8222-222222222222'

const form = {
  dataSourceKey: 'GEMTEX',
  version: 2,
  basicFields: [],
  elements: [
    { fieldId: AIM, page: 4, order: 0, type: FormElementType.ShortText, label: { en: 'Aim' }, required: true },
    { fieldId: NOTE, page: 4, order: 1, type: FormElementType.LongText, label: { en: 'Note' } },
  ],
} as unknown as IFormDefinition

const application = (answers: Record<string, unknown> = {}) =>
  ({ configuredDataSources: [{ key: 'GEMTEX', formVersion: 2, answers }] }) as unknown as IProposal

const mountPart = (step: CreatPrposalSteps, proposal = application(), reviewMode = false) =>
  mount(ConfiguredStepPart, {
    props: {
      step,
      reviewMode,
      modelValue: proposal,
      'onUpdate:modelValue': (value: IProposal) => Object.assign(proposal, value),
    },
    global: { plugins: [ElementPlus] },
  })

describe('configured-form step helpers', () => {
  it('maps the wizard steps with own questions to pages 3 to 8', () => {
    expect(WIZARD_PAGE_OF_STEP[CreatPrposalSteps.Variables]).toBe(3)
    expect(WIZARD_PAGE_OF_STEP[CreatPrposalSteps.ResearchProject]).toBe(8)
    expect(WIZARD_PAGE_OF_STEP[CreatPrposalSteps.DataSources]).toBeUndefined()
    expect(WIZARD_PAGE_OF_STEP[CreatPrposalSteps.FinalCheck]).toBeUndefined()
  })

  it('counts only the required questions without an answer', () => {
    expect(missingAnswersOfPage(form.elements, 4, {}).map((element) => element.fieldId)).toEqual([AIM])
    expect(missingAnswersOfPage(form.elements, 4, { [AIM]: '  ' })).toHaveLength(1)
    expect(missingAnswersOfPage(form.elements, 4, { [AIM]: 'Find cohorts' })).toHaveLength(0)
  })

  it('counts a chosen "Other, please specify" without its text, also in an optional question (FDPG-10)', () => {
    const choice = {
      fieldId: NOTE,
      page: 4,
      order: 0,
      type: FormElementType.MultipleChoice,
      label: { en: 'Sources' },
      options: [
        { optionId: 'registry', label: { en: 'Registry' } },
        { optionId: 'other', label: { en: 'Other' }, specify: true },
      ],
    } as IFormElement
    expect(missingAnswersOfPage([choice], 4, {})).toHaveLength(0)
    expect(missingAnswersOfPage([choice], 4, { [NOTE]: ['registry'] })).toHaveLength(0)
    expect(missingAnswersOfPage([choice], 4, { [NOTE]: ['other'] })).toHaveLength(1)
    expect(missingAnswersOfPage([choice], 4, { [NOTE]: ['other'], [`${NOTE}.specify`]: ' ' })).toHaveLength(1)
    expect(missingAnswersOfPage([choice], 4, { [NOTE]: ['other'], [`${NOTE}.specify`]: 'Letters' })).toHaveLength(0)
  })
})

describe('ConfiguredStepPart', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    clearReleasedForms()
    getVersion.mockResolvedValue(form)
  })

  it('shows the questions of the released version the application holds, in a tab', async () => {
    const wrapper = mountPart(CreatPrposalSteps.Casesohort)
    await flushPromises()

    expect(getVersion).toHaveBeenCalledWith('GEMTEX', 2)
    expect(loadOne).toHaveBeenCalledWith('GEMTEX')
    const tab = wrapper.get('[data-testid="configured-tab-GEMTEX"]')
    expect(tab.attributes('role')).toBe('tab')
    expect(tab.attributes('aria-selected')).toBe('true')
    expect(tab.text()).toContain('GeMTeX')
    expect(wrapper.get('[role="tabpanel"]').attributes('aria-labelledby')).toBe(tab.attributes('id'))
    expect(wrapper.find('[data-testid="configured-question-list-4"]').exists()).toBe(true)
  })

  it('marks the fields missing and then the tab complete', async () => {
    const proposal = application()
    const wrapper = mountPart(CreatPrposalSteps.Casesohort, proposal)
    await flushPromises()
    expect(wrapper.get('[data-testid="configured-tab-missing-GEMTEX"]').text()).toContain('"count":1')

    await wrapper.setProps({ modelValue: application({ [AIM]: 'Find cohorts' }) })
    expect(wrapper.find('[data-testid="configured-tab-missing-GEMTEX"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="configured-tab-complete-GEMTEX"]').exists()).toBe(true)
  })

  it('writes the answers into the part of the application', async () => {
    const proposal = application()
    const wrapper = mountPart(CreatPrposalSteps.Casesohort, proposal)
    await flushPromises()

    await wrapper.get(`[data-testid="configured-question-${AIM}"] input`).setValue('Find cohorts')
    expect(proposal.configuredDataSources?.[0]).toEqual({
      key: 'GEMTEX',
      formVersion: 2,
      answers: { [AIM]: 'Find cohorts' },
    })
  })

  it('marks a missing required question in red only once the page was checked (FDPG-7)', async () => {
    const wrapper = mountPart(CreatPrposalSteps.Casesohort)
    await flushPromises()
    expect(wrapper.find('[data-testid="configured-question-error"]').exists()).toBe(false)

    await wrapper.setProps({ showMissing: true })
    const errors = wrapper.findAll('[data-testid="configured-question-error"]')
    expect(errors).toHaveLength(1)
    expect(errors[0].text()).toBe('proposal.answerProblem_ANSWER_REQUIRED')
    const question = wrapper.get(`[data-testid="configured-question-${AIM}"]`)
    expect(question.classes()).toContain('is-missing')
    expect(question.get('input').attributes('aria-describedby')).toContain(errors[0].attributes('id'))

    await wrapper.setProps({ modelValue: application({ [AIM]: 'Find cohorts' }) })
    expect(wrapper.find('[data-testid="configured-question-error"]').exists()).toBe(false)
  })

  it('marks a required question in red when its answer is cleared', async () => {
    const wrapper = mountPart(CreatPrposalSteps.Casesohort, application({ [AIM]: 'Find cohorts' }))
    await flushPromises()
    await wrapper.get(`[data-testid="configured-question-${AIM}"] input`).setValue('')
    await wrapper.setProps({ modelValue: application({ [AIM]: '' }) })
    expect(wrapper.find('[data-testid="configured-question-error"]').exists()).toBe(true)
  })

  it('marks nothing in red in review mode', async () => {
    const wrapper = mountPart(CreatPrposalSteps.Casesohort, application(), true)
    await wrapper.setProps({ showMissing: true })
    await flushPromises()
    expect(wrapper.find('[data-testid="configured-question-error"]').exists()).toBe(false)
  })

  it('loads the released version once for all pages', async () => {
    mountPart(CreatPrposalSteps.Casesohort)
    mountPart(CreatPrposalSteps.DataUsage)
    await flushPromises()
    expect(getVersion).toHaveBeenCalledTimes(1)
  })

  it('shows no tab on a page without own questions, nor on the data-source and final-check steps', async () => {
    const onPageFive = mountPart(CreatPrposalSteps.DataUsage)
    const onPageOne = mountPart(CreatPrposalSteps.DataSources)
    await flushPromises()
    expect(onPageFive.find('[role="tablist"]').exists()).toBe(false)
    expect(onPageOne.find('[role="tablist"]').exists()).toBe(false)
  })

  it('says so when the form cannot be loaded', async () => {
    getVersion.mockRejectedValueOnce(new Error('404'))
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const wrapper = mountPart(CreatPrposalSteps.Casesohort)
    await flushPromises()
    expect(wrapper.find('[data-testid="configured-tab-error-GEMTEX"]').exists()).toBe(true)
  })
})

describe('follow-up questions (FDPG-11)', () => {
  const PUBLICATION = '33333333-3333-4333-8333-333333333333'
  const DEGREE = '44444444-4444-4444-8444-444444444444'
  const ARTICLE = '55555555-5555-4555-8555-555555555555'
  const THESIS = '66666666-6666-4666-8666-666666666666'
  const followUpForm = {
    dataSourceKey: 'GEMTEX',
    version: 2,
    basicFields: [],
    elements: [
      {
        fieldId: PUBLICATION,
        page: 4,
        order: 0,
        type: FormElementType.SingleChoice,
        label: { en: 'Publication type' },
        options: [
          { optionId: ARTICLE, label: { en: 'Article' } },
          { optionId: THESIS, label: { en: 'Thesis' } },
        ],
      },
      {
        fieldId: DEGREE,
        page: 4,
        order: 1,
        type: FormElementType.ShortText,
        label: { en: 'Academic degree' },
        required: true,
        condition: { fieldId: PUBLICATION, optionIds: [THESIS] },
      },
    ],
  } as unknown as IFormDefinition

  beforeEach(() => {
    vi.clearAllMocks()
    clearReleasedForms()
    getVersion.mockResolvedValue(followUpForm)
  })

  it('decides visibility from the trigger answer', () => {
    const [, degree] = followUpForm.elements
    expect(isElementVisible(degree, followUpForm.elements, {})).toBe(false)
    expect(isElementVisible(degree, followUpForm.elements, { [PUBLICATION]: ARTICLE })).toBe(false)
    expect(isElementVisible(degree, followUpForm.elements, { [PUBLICATION]: THESIS })).toBe(true)
  })

  it('does not count a hidden follow-up as missing', () => {
    expect(missingAnswersOfPage(followUpForm.elements, 4, { [PUBLICATION]: ARTICLE })).toHaveLength(0)
    expect(missingAnswersOfPage(followUpForm.elements, 4, { [PUBLICATION]: THESIS })).toHaveLength(1)
  })

  it('shows the follow-up under its trigger once "Thesis" is chosen', async () => {
    const wrapper = mountPart(CreatPrposalSteps.Casesohort, application({ [PUBLICATION]: ARTICLE }))
    await flushPromises()
    expect(wrapper.find(`[data-testid="configured-question-${DEGREE}"]`).exists()).toBe(false)

    await wrapper.setProps({ modelValue: application({ [PUBLICATION]: THESIS }) })
    const followUp = wrapper.get(`[data-testid="configured-question-${DEGREE}"]`)
    expect(followUp.classes()).toContain('is-follow-up')
    expect(wrapper.get('[data-testid="configured-tab-missing-GEMTEX"]').text()).toContain('"count":1')
  })
})
