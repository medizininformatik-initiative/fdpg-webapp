import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { shallowMount } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import ProjectResponsibility from '@/pages/Proposals/ProjectResponsibility.vue'
import ProjectResearcher from '@/pages/Proposals/ProjectResearcher.vue'
import ProjectInstitute from '@/pages/Proposals/ProjectInstitute.vue'
import ProjectParticipantCategory from '@/pages/Proposals/ProjectParticipantCategory.vue'
import FdpgLabel from '@/components/FdpgLabel.vue'
import type { IProjectResponsible } from '@/types/proposal.types'

vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-i18n')>()),
  useI18n: vi.fn(() => ({ t: (key: string) => key, locale: { value: 'en' } })),
}))

const emptyResponsible = (): IProjectResponsible =>
  ({
    projectResponsibility: { applicantIsProjectResponsible: false },
    researcher: { title: '', firstName: '', lastName: '', affiliation: '', email: '' },
    institute: {
      miiLocation: undefined,
      name: '',
      streetAddress: '',
      houseNumber: '',
      postalCode: '',
      city: '',
      country: 'DE',
      email: '',
    },
    participantCategory: { category: 'RESEARCHER' },
  }) as unknown as IProjectResponsible

/** Stands in for the form item, which passes `prop` and `rules` on to Element Plus as attributes. */
const FormItemStub = { name: 'FdpgFormItem', props: ['prop', 'rules'], template: '<div><slot /></div>' }

const isRequiredRule = (rule: unknown) => (rule as { required?: boolean }).required === true

/** The props of the form items, by their `prop`, and whether one of their rules makes them required. */
const requiredByProp = (wrapper: ReturnType<typeof shallowMount>) =>
  Object.fromEntries(
    wrapper.findAllComponents(FormItemStub).map((item) => {
      const rules = ([] as unknown[]).concat(item.props('rules') ?? [])
      return [item.props('prop'), rules.some(isRequiredRule)]
    }),
  )

describe('ProjectResponsibility.vue, the responsible person of a configured application (FDPG-7)', () => {
  const formRef = { clearValidate: vi.fn() }
  const mountBlock = (optional: boolean, modelValue = emptyResponsible()) =>
    shallowMount(ProjectResponsibility, {
      props: { modelValue, optional, formRef: formRef as never, locations: [] },
      global: { plugins: [createTestingPinia({ createSpy: vi.fn })], stubs: { TaskViewer: true } },
    })

  it('requires the person, the institution and the category as today when the block is not optional', () => {
    const wrapper = mountBlock(false)
    expect(wrapper.findComponent(ProjectResearcher).props('optional')).toBe(false)
    expect(wrapper.findComponent(ProjectInstitute).props('optional')).toBe(false)
    expect(wrapper.findComponent(ProjectParticipantCategory).props('required')).toBe(true)
  })

  it('requires nothing in an optional block nobody has typed into', () => {
    const wrapper = mountBlock(true)
    expect(wrapper.findComponent(ProjectResearcher).props('optional')).toBe(true)
    expect(wrapper.findComponent(ProjectInstitute).props('optional')).toBe(true)
    expect(wrapper.findComponent(ProjectParticipantCategory).props('required')).toBe(false)
  })

  it('requires the whole block once a field is filled in, and clears the marks when it is empty again', async () => {
    const responsible = emptyResponsible()
    responsible.researcher.lastName = 'Muster'
    const wrapper = mountBlock(true, responsible)
    expect(wrapper.findComponent(ProjectResearcher).props('optional')).toBe(false)
    expect(wrapper.findComponent(ProjectParticipantCategory).props('required')).toBe(true)

    formRef.clearValidate.mockClear()
    await wrapper.setProps({ modelValue: emptyResponsible() })
    await nextTick()
    expect(wrapper.findComponent(ProjectResearcher).props('optional')).toBe(true)
    expect(formRef.clearValidate).toHaveBeenCalledWith(
      expect.arrayContaining(['projectResponsible.researcher.lastName', 'projectResponsible.institute.name']),
    )
  })
})

describe('ProjectResearcher.vue and ProjectInstitute.vue, optional (FDPG-7)', () => {
  const mountPart = (component: typeof ProjectResearcher | typeof ProjectInstitute, optional: boolean) => {
    const responsible = emptyResponsible()
    return shallowMount(component as never, {
      props: {
        modelValue: component === ProjectResearcher ? responsible.researcher : responsible.institute,
        identifier: 'projectResponsible',
        locations: [],
        optional,
      },
      global: { plugins: [createTestingPinia({ createSpy: vi.fn })], stubs: { FdpgFormItem: FormItemStub }, renderStubDefaultSlot: true },
    })
  }

  it('requires the name and e-mail of the person as today, and none of them when optional', () => {
    const today = requiredByProp(mountPart(ProjectResearcher, false))
    expect(today['projectResponsible.researcher.lastName']).toBe(true)
    expect(today['projectResponsible.researcher.email']).toBe(true)
    const optional = mountPart(ProjectResearcher, true)
    expect(Object.values(requiredByProp(optional)).some(Boolean)).toBe(false)
    expect(optional.findComponent(FdpgLabel).props('required')).toBe(false)
  })

  it('requires the address of the institution as today, and none of it when optional', () => {
    const today = requiredByProp(mountPart(ProjectInstitute, false))
    expect(today['projectResponsible.institute.name']).toBe(true)
    expect(today['projectResponsible.institute.city']).toBe(true)
    const optional = mountPart(ProjectInstitute, true)
    expect(Object.values(requiredByProp(optional)).some(Boolean)).toBe(false)
    expect(optional.findComponent(FdpgLabel).props('required')).toBe(false)
  })
})
