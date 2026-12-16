import FdpgLabel from '@/components/FdpgLabel.vue'
import FdpgSelect from '@/components/FdpgSelect.vue'
import de from '@/locales/de.json'
import en from '@/locales/en.json'
import { mockProposal } from '@/mocks/proposal.mock'
import type { IGeneralProjectInformation, IProposal } from '@/types/proposal.types'
import { createTestingPinia } from '@pinia/testing'
import { mount } from '@vue/test-utils'
import GeneralProjectInformation from '../GeneralProjectInformation.vue'

vi.mock('vue-i18n', () => ({
  useI18n: vi.fn().mockImplementation(() => ({
    t: vi.fn((key: string) => key),
    locale: {
      value: 'de-DE',
    },
  })),
}))

const cloneGeneralProjectInformation = (): IGeneralProjectInformation =>
  JSON.parse(JSON.stringify(mockProposal.userProject.generalProjectInformation))

const mountComponent = () => {
  const modelValue = cloneGeneralProjectInformation()
  return mount(GeneralProjectInformation, {
    global: {
      plugins: [createTestingPinia()],
      stubs: [],
    },
    props: {
      reviewMode: false,
      modelValue,
    },
  })
}

const mountRegisteringForm = (projectCategory?: string) => {
  const modelValue = cloneGeneralProjectInformation()
  const registerInfo = { projectCategory } as IProposal['registerInfo']
  return mount(GeneralProjectInformation, {
    global: {
      plugins: [createTestingPinia()],
      stubs: [],
    },
    props: {
      reviewMode: false,
      modelValue,
      registerInfo,
      isRegisteringForm: true,
    },
  })
}

describe('GeneralProjectInformation.vue', () => {
  let wrapper: ReturnType<typeof mountComponent>

  beforeEach(() => {
    wrapper = mountComponent()
  })

  it('renders', () => {
    expect(wrapper).toBeTruthy()
  })

  it('does not show the project category outside a registration', () => {
    expect(wrapper.findComponent(FdpgSelect).exists()).toBe(false)
  })

  describe('registration', () => {
    it('offers exactly the project categories the API knows, in order', () => {
      // fdpg-api/src/modules/proposal/utils/project-category-media.util.ts holds the same keys with the
      // media IDs of their images, so a category added on one side only fails a test on that side.
      const registeringForm = mountRegisteringForm('category1')

      expect(registeringForm.findComponent(FdpgSelect).props('options')).toEqual([
        { value: 'category1', label: 'registeringForm.registerForm_projectCategory1' },
        { value: 'category2', label: 'registeringForm.registerForm_projectCategory2' },
        { value: 'category3', label: 'registeringForm.registerForm_projectCategory3' },
        { value: 'category4', label: 'registeringForm.registerForm_projectCategory4' },
        { value: 'category5', label: 'registeringForm.registerForm_projectCategory5' },
        { value: 'category6', label: 'registeringForm.registerForm_projectCategory6' },
        { value: 'category7', label: 'registeringForm.registerForm_projectCategory7' },
        { value: 'category8', label: 'registeringForm.registerForm_projectCategory8' },
        { value: 'category9', label: 'registeringForm.registerForm_projectCategory9' },
        { value: 'category10', label: 'registeringForm.registerForm_projectCategory10' },
        { value: 'category11', label: 'registeringForm.registerForm_projectCategory11' },
      ])
    })

    it('keeps a stored category the list does not know', () => {
      const registeringForm = mountRegisteringForm('Some Category')

      expect(registeringForm.findComponent(FdpgSelect).props('modelValue')).toBe('Some Category')
      expect(registeringForm.emitted('update:registerInfo')).toBeUndefined()
    })

    it('shows the label of the project URL field', () => {
      const registeringForm = mountRegisteringForm('category1')

      const projectUrlLabel = registeringForm
        .findAllComponents(FdpgLabel)
        .find((label) => label.props('htmlFor') === 'proposal.projectUrl')
      expect(projectUrlLabel?.text()).toBe('proposal.projectUrl')
    })
  })

  describe('texts of the project categories', () => {
    const registeringFormTexts = {
      en: en.registeringForm as Record<string, string>,
      de: de.registeringForm as Record<string, string>,
    }
    const categoryNumbers = Array.from({ length: 11 }, (_, index) => index + 1)

    it.each(categoryNumbers)('has an English and a German text for category %i', (categoryNumber) => {
      const key = `registerForm_projectCategory${categoryNumber}`

      expect(registeringFormTexts.en[key]).toBeTruthy()
      expect(registeringFormTexts.de[key]).toBeTruthy()
    })

    it('names category 11 "Stroke" and "Schlaganfall"', () => {
      expect(registeringFormTexts.en.registerForm_projectCategory11).toBe('Stroke')
      expect(registeringFormTexts.de.registerForm_projectCategory11).toBe('Schlaganfall')
    })
  })

  describe('project duration in an application to a configured data source (FDPG-7)', () => {
    const mountConfigured = (asked: boolean) =>
      mount(GeneralProjectInformation, {
        global: { plugins: [createTestingPinia()], stubs: [] },
        props: {
          reviewMode: false,
          modelValue: cloneGeneralProjectInformation(),
          basicFields: { isAsked: (key: string) => key !== 'projectDuration' || asked, isRequired: () => false },
        },
      })

    it('leaves the field out when the data source switched it off', () => {
      const configured = mountConfigured(false)
      expect(configured.find('[data-testId="generalProjectInformationForm.projectDuration"]').exists()).toBe(false)
    })

    it('asks it without the required mark when the data source keeps it', () => {
      const configured = mountConfigured(true)
      expect(configured.find('[data-testId="generalProjectInformationForm.projectDuration"]').exists()).toBe(true)
      const label = configured
        .findAllComponents(FdpgLabel)
        .find((candidate) => candidate.props('htmlFor') === 'proposal.projectDuration')
      expect(label?.props('required')).toBe(false)
    })

    it('asks it as today without data source settings', () => {
      expect(wrapper.find('[data-testId="generalProjectInformationForm.projectDuration"]').exists()).toBe(true)
      const label = wrapper
        .findAllComponents(FdpgLabel)
        .find((candidate) => candidate.props('htmlFor') === 'proposal.projectDuration')
      expect(label?.props('required')).toBe(true)
    })
  })
})
