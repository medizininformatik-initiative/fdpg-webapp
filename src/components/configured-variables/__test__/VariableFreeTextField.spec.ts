import VariableFreeTextField from '@/components/configured-variables/VariableFreeTextField.vue'
import { VariableMethod } from '@/types/data-source-config.types'
import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { describe, expect, it, vi } from 'vitest'

vi.mock('vue-i18n', async (original) => ({
  ...(await original<typeof import('vue-i18n')>()),
  useI18n: () => ({ t: (key: string) => key, locale: { value: 'en' } }),
}))

const hasHint = (props: Record<string, unknown>) =>
  mount(VariableFreeTextField, {
    props: { method: VariableMethod.C, showMissing: true, ...props },
    global: { plugins: [ElementPlus] },
  })
    .find('[data-testid="variable-free-text-error"]')
    .exists()

describe('VariableFreeTextField.vue, the red hint (FDPG-7)', () => {
  it('marks a required text without an answer once the page was checked', () => {
    expect(hasHint({})).toBe(true)
    expect(hasHint({ modelValue: '  ' })).toBe(true)
    expect(hasHint({ method: VariableMethod.A, settings: { freeTextRequired: true } })).toBe(true)
  })

  it('stays quiet before the check, with an answer, for an optional text and where nothing can be typed', () => {
    expect(hasHint({ showMissing: false })).toBe(false)
    expect(hasHint({ modelValue: 'Blood pressure' })).toBe(false)
    expect(hasHint({ method: VariableMethod.A })).toBe(false)
    expect(hasHint({ disabled: true })).toBe(false)
  })
})

describe('VariableFreeTextField.vue, the info text (FDPG-61)', () => {
  const field = (props: Record<string, unknown>) =>
    mount(VariableFreeTextField, { props, global: { plugins: [ElementPlus] }, attachTo: document.body })

  it('shows a Method A field\'s info text behind a "?" that opens and closes it', async () => {
    const wrapper = field({ method: VariableMethod.A, settings: { freeTextInfo: { en: 'Name the waves too' } } })
    const toggle = wrapper.find('[data-testid="variable-free-text-info-toggle"]')
    const info = wrapper.find('[data-testid="variable-free-text-info"]')

    expect(info.text()).toBe('Name the waves too')
    expect(info.isVisible()).toBe(false)
    expect(toggle.attributes('aria-expanded')).toBe('false')

    await toggle.trigger('click')

    expect(info.isVisible()).toBe(true)
    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(toggle.attributes('aria-controls')).toBe(info.attributes('id'))
    await flushPromises()
    wrapper.unmount()
  })

  it('shows it where nothing can be typed too: the preview and the data source\'s pane', async () => {
    const wrapper = field({ method: VariableMethod.B, settings: { freeTextInfo: { en: 'Hint' } }, disabled: true })

    expect(wrapper.find('[data-testid="variable-free-text-info-toggle"]').exists()).toBe(true)
    await flushPromises()
    wrapper.unmount()
  })

  it('shows no "?" without an info text, and none for Method C', () => {
    expect(field({ method: VariableMethod.A }).find('[data-testid="variable-free-text-info-toggle"]').exists()).toBe(
      false,
    )
    expect(
      field({ method: VariableMethod.C, settings: { freeTextInfo: { en: 'left from Method A' } } })
        .find('[data-testid="variable-free-text-info-toggle"]')
        .exists(),
    ).toBe(false)
  })
})
