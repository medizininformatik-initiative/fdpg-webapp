import VariablesFreeTextSettings from '@/components/config-template/VariablesFreeTextSettings.vue'
import { VariableMethod } from '@/types/data-source-config.types'
import { VariablesSettingsSource, type IVariablesFreeTextSettings } from '@/types/variables-settings.types'
import { fireEvent, render, screen } from '@testing-library/vue'
import { flushPromises } from '@vue/test-utils'
import { AxiosError, AxiosHeaders } from 'axios'
import ElementPlus from 'element-plus'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getMine = vi.fn()
const get = vi.fn()
const save = vi.fn()
const showErrorMessage = vi.fn()
const showSuccessMessage = vi.fn()

vi.mock('@/services/data-source-config/data-source-config.service', () => ({
  DataSourceConfigService: vi.fn().mockImplementation(() => ({ getMine })),
}))

vi.mock('@/services/form-definition/variables-settings.service', () => ({
  VariablesSettingsService: vi.fn().mockImplementation(() => ({ get, save })),
}))

vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({
    t: (key: string, params?: Record<string, unknown>) => (params ? `${key} ${JSON.stringify(params)}` : key),
    te: () => true,
    locale: ref('en'),
  })),
}))

vi.mock('@/composables/use-notifications', () => ({
  default: vi.fn(() => ({ showErrorMessage, showSuccessMessage })),
}))

const settings = (overrides: Partial<IVariablesFreeTextSettings> = {}): IVariablesFreeTextSettings => ({
  key: 'GEMTEX',
  variableMethod: VariableMethod.A,
  source: VariablesSettingsSource.Draft,
  editable: true,
  freeTextRequired: false,
  ...overrides,
})

const renderPart = async (stored = settings()) => {
  get.mockResolvedValue(stored)
  const result = render(VariablesFreeTextSettings, { global: { plugins: [ElementPlus] } })
  await flushPromises()
  return result
}

const conflict = () =>
  new AxiosError('Request failed', '409', undefined, undefined, {
    status: 409,
    statusText: '',
    data: {},
    headers: {},
    config: { headers: new AxiosHeaders() },
  })

describe('VariablesFreeTextSettings.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getMine.mockResolvedValue([{ key: 'GEMTEX' }])
  })

  it('offers the label and the required switch of a Method A data source, and no description', async () => {
    await renderPart(settings({ freeTextLabel: { en: 'Anything we should know?' }, freeTextRequired: true }))

    expect((screen.getByTestId('free-text-label-en') as HTMLInputElement).value).toBe('Anything we should know?')
    expect(screen.getByTestId('free-text-required')).toBeInTheDocument()
    expect(screen.queryByTestId('free-text-description-en')).not.toBeInTheDocument()
  })

  it('offers the description in both languages for Method C, and no required switch', async () => {
    await renderPart(
      settings({
        variableMethod: VariableMethod.C,
        methodCDescription: { de: 'Beschreiben Sie die Daten', en: 'Describe the data' },
      }),
    )

    expect((screen.getByTestId('free-text-description-de') as HTMLTextAreaElement).value).toBe(
      'Beschreiben Sie die Daten',
    )
    expect(screen.queryByTestId('free-text-required')).not.toBeInTheDocument()
    expect(screen.queryByTestId('free-text-label-en')).not.toBeInTheDocument()
  })

  it('shows what researchers see on page 3, with the change before it is saved', async () => {
    await renderPart(settings({ variableMethod: VariableMethod.C }))

    await fireEvent.update(screen.getByTestId('free-text-description-en'), 'Name the measurements')

    expect(screen.getByTestId('free-text-pane')).toHaveTextContent('Name the measurements')
  })

  it('saves what the form holds and keeps the answer as the new stored state', async () => {
    await renderPart()
    save.mockResolvedValue(settings({ freeTextLabel: { en: 'Anything we should know?' } }))

    await fireEvent.update(screen.getByTestId('free-text-label-en'), 'Anything we should know?')
    await fireEvent.click(screen.getByTestId('free-text-save'))
    await flushPromises()

    expect(save).toHaveBeenCalledWith('GEMTEX', {
      methodCDescription: { de: undefined, en: undefined },
      freeTextLabel: { de: undefined, en: 'Anything we should know?' },
      freeTextInfo: { de: undefined, en: undefined },
      freeTextRequired: false,
    })
    expect(showSuccessMessage).toHaveBeenCalled()
    expect(screen.getByTestId('free-text-save')).toBeDisabled()
  })

  it('offers an info text in both languages for Method A and B, saves it and shows it in the pane (FDPG-61)', async () => {
    await renderPart(settings({ freeTextInfo: { de: 'Auch die Wellen' } }))
    save.mockResolvedValue(settings({ freeTextInfo: { de: 'Auch die Wellen', en: 'Name the waves too' } }))

    expect((screen.getByTestId('free-text-info-de') as HTMLTextAreaElement).value).toBe('Auch die Wellen')
    await fireEvent.update(screen.getByTestId('free-text-info-en'), 'Name the waves too')
    expect(screen.getByTestId('free-text-pane')).toHaveTextContent('Name the waves too')
    await fireEvent.click(screen.getByTestId('free-text-save'))
    await flushPromises()

    expect(save).toHaveBeenCalledWith(
      'GEMTEX',
      expect.objectContaining({ freeTextInfo: { de: 'Auch die Wellen', en: 'Name the waves too' } }),
    )
  })

  it('offers no info text for Method C, whose description stands above the field', async () => {
    await renderPart(settings({ variableMethod: VariableMethod.C }))

    expect(screen.queryByTestId('free-text-info-en')).not.toBeInTheDocument()
  })

  it('puts the stored settings back when the changes are undone', async () => {
    await renderPart(settings({ freeTextLabel: { en: 'Anything we should know?' } }))

    await fireEvent.update(screen.getByTestId('free-text-label-en'), 'Something else')
    await fireEvent.click(screen.getByTestId('free-text-undo'))

    expect((screen.getByTestId('free-text-label-en') as HTMLInputElement).value).toBe('Anything we should know?')
    expect(save).not.toHaveBeenCalled()
  })

  it('cannot be changed while a form version waits for Admin', async () => {
    await renderPart(settings({ source: VariablesSettingsSource.Pending, editable: false }))

    expect(screen.getByTestId('free-text-waiting')).toBeInTheDocument()
    expect(screen.getByTestId('free-text-label-en')).toBeDisabled()
    expect(screen.getByTestId('free-text-save')).toBeDisabled()
  })

  it('says where the settings stand', async () => {
    const { unmount } = await renderPart(settings({ source: VariablesSettingsSource.Released, version: 3 }))
    expect(screen.getByTestId('free-text-state')).toHaveTextContent('admin.freeText_stateReleased')
    unmount()

    await renderPart(settings({ source: VariablesSettingsSource.None }))
    expect(screen.getByTestId('free-text-state')).toHaveTextContent('admin.freeText_stateNone')
  })

  it('reports a save the API refused because a version waits', async () => {
    await renderPart()
    save.mockRejectedValue(conflict())

    await fireEvent.update(screen.getByTestId('free-text-label-en'), 'Anything we should know?')
    await fireEvent.click(screen.getByTestId('free-text-save'))
    await flushPromises()

    expect(showErrorMessage).toHaveBeenCalledWith('admin.freeText_waiting')
  })

  it('shows nothing for an account without a data source', async () => {
    getMine.mockResolvedValue([])

    render(VariablesFreeTextSettings, { global: { plugins: [ElementPlus] } })
    await flushPromises()

    expect(screen.queryByTestId('free-text-settings')).not.toBeInTheDocument()
    expect(get).not.toHaveBeenCalled()
  })
})
