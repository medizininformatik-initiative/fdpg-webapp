import VariableFreeTextField from '@/components/configured-variables/VariableFreeTextField.vue'
import { VariableMethod } from '@/types/data-source-config.types'
import { mount } from '@vue/test-utils'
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
