import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { fireEvent, render, screen } from '@testing-library/vue'
import ElementPlus from 'element-plus'
import { ref } from 'vue'
import FormEditorReleaseDialog from '@/components/form-editor/FormEditorReleaseDialog.vue'
import { FormElementType, type IFormElement, type IFormProblem } from '@/types/form-definition.types'
import type { IDraftChanges } from '@/utils/form-editor.util'

vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({
    t: (key: string, values?: Record<string, unknown>, plural?: number) =>
      key + (values ? JSON.stringify(values) : '') + (plural === undefined ? '' : `#${plural}`),
    locale: ref('en'),
  })),
}))

const question = (en: string): IFormElement => ({
  page: 5,
  order: 0,
  type: FormElementType.ShortText,
  label: { de: '', en },
})

const noChanges = (): IDraftChanges => ({ added: [], changed: [], retired: [], askedAgain: [], basicFields: [] })

/** Element Plus opens the dialog one tick after it mounts. */
const renderDialog = async (props: Partial<InstanceType<typeof FormEditorReleaseDialog>['$props']> = {}) => {
  const view = render(FormEditorReleaseDialog, {
    props: {
      modelValue: true,
      nextVersion: 2,
      liveVersion: 1,
      changes: noChanges(),
      basicFieldsOn: 3,
      errors: [],
      sending: false,
      describe: (problem: IFormProblem) => `problem ${problem.code}`,
      ...props,
    },
    global: { plugins: [ElementPlus] },
  })
  await flushPromises()
  return view
}

const sendButton = () => screen.getByTestId('form-editor-send') as HTMLButtonElement

describe('FormEditorReleaseDialog.vue (FDPG-13)', () => {
  it('lists the changes against the live version by kind, and a question without a label by its placeholder', async () => {
    await renderDialog({
      changes: {
        added: [question('New'), question('')],
        changed: [question('Edited')],
        askedAgain: [question('Back')],
        retired: [question('Gone')],
        basicFields: [{ key: 'keywords', enabled: false, required: false }],
      },
    })
    const list = screen.getByTestId('form-editor-request-changes').textContent ?? ''
    expect(list).toContain('admin.formEditor_changeAdded')
    expect(list).toContain('New; admin.formEditor_noLabel')
    expect(list).toContain('Edited')
    expect(list).toContain('Back')
    expect(list).toContain('Gone')
    expect(list).toContain('admin.releases_basicField_keywords: admin.formEditor_basicStateOff')
    expect(list).not.toContain('admin.formEditor_noChanges')
    expect(screen.getByText('admin.formEditor_changesAgainst{"version":1}')).toBeTruthy()
  })

  it('says so when nothing changed against the live version', async () => {
    await renderDialog()
    expect(screen.getByTestId('form-editor-request-changes').textContent).toContain('admin.formEditor_noChanges')
  })

  it('counts the basic fields switched on for version 1, against an empty form', async () => {
    await renderDialog({
      liveVersion: undefined,
      nextVersion: 1,
      changes: { ...noChanges(), added: [question('First')] },
    })
    const list = screen.getByTestId('form-editor-request-changes').textContent ?? ''
    expect(list).toContain('admin.formEditor_basicFieldsOn{"n":3}')
    expect(list).not.toContain('admin.formEditor_noChanges')
    expect(screen.getByText('admin.formEditor_changesAgainstEmpty')).toBeTruthy()
  })

  it('blocks "Send to Admin" while errors are open, with the count in its plural form', async () => {
    await renderDialog({ errors: [{ code: 'CHOICE_TOO_FEW_OPTIONS' }, { code: 'QUESTION_LABEL_MISSING' }] })
    const alert = screen.getByTestId('form-editor-request-errors').textContent ?? ''
    expect(alert).toContain('admin.formEditor_requestBlocked{"n":2}#2')
    expect(alert).toContain('problem CHOICE_TOO_FEW_OPTIONS')
    expect(sendButton().disabled).toBe(true)
  })

  it('needs the change note in both languages and sends it', async () => {
    const view = await renderDialog()
    expect(sendButton().disabled).toBe(true)
    expect(screen.getByText('admin.formEditor_changeNoteBoth')).toBeTruthy()
    await fireEvent.update(screen.getByTestId('form-editor-note-de'), 'Neue Frage')
    expect(sendButton().disabled).toBe(true)
    await fireEvent.update(screen.getByTestId('form-editor-note-en'), '  ')
    expect(sendButton().disabled).toBe(true)
    await fireEvent.update(screen.getByTestId('form-editor-note-en'), 'New question')
    expect(sendButton().disabled).toBe(false)
    await fireEvent.click(sendButton())
    expect(view.emitted('send')).toEqual([[{ de: 'Neue Frage', en: 'New question' }]])
  })

  it('does not send twice while the request runs', async () => {
    await renderDialog({ sending: true })
    expect(sendButton().disabled).toBe(true)
  })

  it('starts with an empty note each time it opens', async () => {
    const view = await renderDialog()
    await fireEvent.update(screen.getByTestId('form-editor-note-de'), 'Alt')
    await view.rerender({ modelValue: false })
    await view.rerender({ modelValue: true })
    await flushPromises()
    expect((screen.getByTestId('form-editor-note-de') as HTMLTextAreaElement).value).toBe('')
  })
})
