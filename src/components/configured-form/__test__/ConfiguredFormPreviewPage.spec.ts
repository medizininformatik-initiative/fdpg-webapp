import ConfiguredFormPreviewPage from '../ConfiguredFormPreviewPage.vue'
import { Role } from '@/types/oidc.types'
import { createTestingPinia } from '@pinia/testing'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { getMine, getPreviewForms, showErrorMessage } = vi.hoisted(() => ({
  getMine: vi.fn(),
  getPreviewForms: vi.fn(),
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
    getPreviewForms = getPreviewForms
  },
}))
vi.mock('vue-i18n', async (original) => ({
  ...(await original<typeof import('vue-i18n')>()),
  useI18n: () => ({
    t: (key: string, params?: { version: number }) => [key, params?.version].filter(Boolean).join(' '),
    locale: { value: 'en' },
  }),
}))
vi.mock('@/composables/use-notifications', () => ({ default: () => ({ showErrorMessage }) }))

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
    versions: () => wrapper.findAll('.el-radio-button').map((button) => button.text()),
    show: (index: number) => wrapper.findAll('.el-radio-button input')[index].setValue(true),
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
    getPreviewForms.mockImplementation(async (key: string) => [{ _id: key, state: 'DRAFT' }])
  })

  it('shows a DataSourceAdmin the form of the data source chosen on /ds, without a choice here', async () => {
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

  it("names the data source for page 9's line: its short name, else its key", async () => {
    const page = await open(Role.Admin)
    expect(page.preview().props('dataSourceLabel')).toBe('GeMTeX')
    page.choose('DIFE')
    await flushPromises()
    expect(page.preview().props('dataSourceLabel')).toBe('DIFE')
  })

  it('offers the live version, the waiting one and the draft, and opens on the draft', async () => {
    getPreviewForms.mockResolvedValue([
      { _id: 'l', state: 'RELEASED', version: 2 },
      { _id: 'p', state: 'PENDING' },
      { _id: 'd', state: 'SENT_BACK' },
    ])
    const page = await open(Role.DataSourceAdmin)
    expect(page.versions()).toEqual([
      'admin.formPreview_live 2',
      'admin.formPreview_waiting 3',
      'admin.formPreview_draft',
    ])
    expect(page.shown()).toBe('d')
    await page.show(0)
    expect(page.shown()).toBe('l')
  })

  it('shows the live version when there is no draft', async () => {
    getPreviewForms.mockResolvedValue([{ _id: 'l', state: 'RELEASED', version: 1 }])
    const page = await open(Role.FdpgMember)
    expect(page.shown()).toBe('l')
  })

  it('keeps the page while the version changes', async () => {
    getPreviewForms.mockResolvedValue([
      { _id: 'l', state: 'RELEASED', version: 1 },
      { _id: 'd', state: 'DRAFT' },
    ])
    const page = await open(Role.DataSourceAdmin)
    page.preview().vm.$emit('update:page', 6)
    await page.show(0)
    expect(page.preview().props('page')).toBe(6)
  })

  it('keeps the last choice when an earlier answer arrives late', async () => {
    const page = await open(Role.FdpgMember)
    let late: (forms: unknown) => void = () => undefined
    getPreviewForms.mockImplementationOnce(() => new Promise((resolve) => (late = resolve)))
    page.choose('DIFE')
    page.choose('GEMTEX')
    await flushPromises()
    late([{ _id: 'DIFE', state: 'DRAFT' }])
    await flushPromises()
    expect(page.shown()).toBe('GEMTEX')
  })

  it('says that there is nothing to show without a form, and lets the office choose on', async () => {
    getPreviewForms.mockResolvedValueOnce([])
    const page = await open(Role.FdpgMember)
    expect(page.empty().exists()).toBe(true)
    expect(page.picker().exists()).toBe(true)
    expect(showErrorMessage).not.toHaveBeenCalled()
  })

  it('reports a failure', async () => {
    getPreviewForms.mockRejectedValueOnce(new Error('403'))
    const page = await open(Role.FdpgMember)
    expect(page.preview().exists()).toBe(false)
    expect(page.empty().exists()).toBe(false)
    expect(showErrorMessage).toHaveBeenCalledTimes(1)
  })
})
