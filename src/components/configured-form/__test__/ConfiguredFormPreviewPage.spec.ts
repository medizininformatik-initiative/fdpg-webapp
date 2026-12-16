import ConfiguredFormPreviewPage from '../ConfiguredFormPreviewPage.vue'
import { Role } from '@/types/oidc.types'
import { createTestingPinia } from '@pinia/testing'
import { flushPromises, mount } from '@vue/test-utils'
import { AxiosError, type AxiosResponse } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getMine, getDraft, showErrorMessage } = vi.hoisted(() => ({
  getMine: vi.fn(),
  getDraft: vi.fn(),
  showErrorMessage: vi.fn(),
}))
vi.mock('@/services/data-source-config/data-source-config.service', () => ({
  DataSourceConfigService: class {
    getMine = getMine
  },
}))
vi.mock('@/services/form-definition/form-definition.service', () => ({
  FormDefinitionService: class {
    getBasicFields = vi.fn().mockResolvedValue([])
    getDraft = getDraft
  },
}))
vi.mock('vue-i18n', async (original) => ({
  ...(await original<typeof import('vue-i18n')>()),
  useI18n: () => ({ t: (key: string) => key, locale: { value: 'en' } }),
}))
vi.mock('@/composables/use-notifications', () => ({ default: () => ({ showErrorMessage }) }))

const answer = (status: number) =>
  new AxiosError('refused', undefined, undefined, undefined, { status } as AxiosResponse)

const open = async (role: Role) => {
  const wrapper = mount(ConfiguredFormPreviewPage, {
    global: {
      plugins: [createTestingPinia({ initialState: { auth: { singleKnownRole: role } } })],
      stubs: { ConfiguredFormPreview: true, ElSelect: true, ElOption: true },
      directives: { loading: {} },
    },
  })
  await flushPromises()
  const find = (id: string) => wrapper.find(`[data-testid="${id}"]`)
  return {
    picker: () => find('configured-form-preview-source'),
    empty: () => find('configured-form-preview-no-draft'),
    choose: (key: string) => wrapper.findComponent({ name: 'ElSelect' }).vm.$emit('update:modelValue', key),
    shown: () => wrapper.findComponent({ name: 'ConfiguredFormPreview' }).props('form')?._id,
    preview: () => wrapper.findComponent({ name: 'ConfiguredFormPreview' }),
  }
}

describe('ConfiguredFormPreviewPage.vue (FDPG-17)', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
    getMine.mockResolvedValue([
      { key: 'GEMTEX', shortName: 'GeMTeX', variableMethod: 'A' },
      { key: 'DIFE', variableMethod: 'C' },
    ])
    getDraft.mockImplementation(async (key: string) => ({ _id: key }))
  })

  it('shows a DataSourceAdmin the draft of the data source chosen on /ds, without a choice here', async () => {
    localStorage.setItem('dataSourceAdminKey', 'DIFE')
    const page = await open(Role.DataSourceAdmin)
    expect(page.shown()).toBe('DIFE')
    expect(page.picker().exists()).toBe(false)
  })

  it.each([Role.FdpgMember, Role.Admin])('lets %s choose the data source', async (role) => {
    const page = await open(role)
    expect(page.shown()).toBe('GEMTEX')
    expect(page.preview().props('variableMethod')).toBe('A')
    page.choose('DIFE')
    await flushPromises()
    expect(page.shown()).toBe('DIFE')
    expect(page.preview().props('variableMethod')).toBe('C')
  })

  it('keeps the last choice when an earlier draft arrives late', async () => {
    const page = await open(Role.FdpgMember)
    let late: (form: unknown) => void = () => undefined
    getDraft.mockImplementationOnce(() => new Promise((resolve) => (late = resolve)))
    page.choose('DIFE')
    page.choose('GEMTEX')
    await flushPromises()
    late({ _id: 'DIFE' })
    await flushPromises()
    expect(page.shown()).toBe('GEMTEX')
  })

  it('says that there is nothing to show without a draft, and lets the office choose on', async () => {
    getDraft.mockRejectedValueOnce(answer(404))
    const page = await open(Role.FdpgMember)
    expect(page.empty().exists()).toBe(true)
    expect(page.picker().exists()).toBe(true)
    expect(showErrorMessage).not.toHaveBeenCalled()
  })

  it('reports any other failure', async () => {
    getDraft.mockRejectedValueOnce(answer(403))
    const page = await open(Role.FdpgMember)
    expect(page.preview().exists()).toBe(false)
    expect(page.empty().exists()).toBe(false)
    expect(showErrorMessage).toHaveBeenCalledTimes(1)
  })
})
