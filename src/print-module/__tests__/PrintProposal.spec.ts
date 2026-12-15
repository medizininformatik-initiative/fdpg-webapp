import { flushPromises, shallowMount, type VueWrapper } from '@vue/test-utils'
import PrintProposal from '../pages/PrintProposal.vue'
import { mockProposal } from '@/mocks/proposal.mock'
import { mockDataPrivacyTexts } from '@/mocks/data-privacy.mock'
vi.mock('vue-i18n', async () => {
  // A real ref, as vue-i18n gives it: the template unwraps it (the FDPG-6 statements read the locale).
  const { ref } = await import('vue')
  return {
    useI18n: vi.fn().mockImplementation(() => ({
      t: vi.fn().mockImplementation((key: string, obj?: any) => key + (obj ? JSON.stringify(obj) : '')),
      locale: ref('de-DE'),
    })),
  }
})

describe('PrintProposal', () => {
  let wrapper: VueWrapper<any>

  beforeEach(() => {
    ;(window as any).data = mockProposal
    ;(window as any).dataPrivacyTexts = mockDataPrivacyTexts
    wrapper = shallowMount(PrintProposal, {
      global: {
        plugins: [],
        stubs: [],
      },
    })
  })

  it('renders', () => {
    expect(wrapper).toBeTruthy()
  })

  describe('the variables of a Method B data dictionary (FDPG-32)', () => {
    const configured = (extra: Record<string, unknown> = {}) => ({
      ...JSON.parse(JSON.stringify(mockProposal)),
      selectedDataSources: [],
      configuredDataSources: [
        {
          key: 'RKI_PANEL',
          formVersion: 1,
          waveSelections: [
            { fileId: 'f24', wave: '2024', version: '1.0', variables: ['age', 'age5D'] },
            { fileId: 'f25', wave: '2025', version: '1.1', variables: ['KHchronbeh2'] },
          ],
        },
      ],
      ...extra,
    })
    const mountWith = async (data: unknown) => {
      ;(window as any).data = data
      const mounted = shallowMount(PrintProposal, { global: { plugins: [], stubs: [] } })
      await flushPromises()
      return mounted
    }
    const headings = (mounted: VueWrapper<any>) => mounted.findAll('h2').map((h2) => h2.text().replace(/\s+/g, ' '))

    it('prints each wave with its file version and the variable names, as the last numbered section', async () => {
      const mounted = await mountWith(configured())
      const titles = headings(mounted)

      expect(titles.at(-1)).toBe(`${titles.length}. proposal.variableSelection_title`)
      const waves = mounted.findAll('[data-testid="print-wave-selection"]')
      expect(waves.map((wave) => wave.find('h3').text())).toEqual([
        'proposal.variableSelection_wave{"wave":"2024"} · proposal.variableSelection_fileVersion{"version":"1.0"}',
        'proposal.variableSelection_wave{"wave":"2025"} · proposal.variableSelection_fileVersion{"version":"1.1"}',
      ])
      expect(waves.map((wave) => wave.find('p').text())).toEqual(['age, age5D', 'KHchronbeh2'])
    })

    it('numbers it after the confirmed final-check statements', async () => {
      const mounted = await mountWith(
        configured({
          finalCheckConfirmations: [
            {
              guideVersion: 1,
              proposalVersion: { mayor: 1, minor: 0 },
              confirmedAt: '2026-12-15T10:00:00.000Z',
              statements: [{ statementId: 's1', text: { en: '<p>One</p>' } }],
            },
          ],
        }),
      )
      const titles = headings(mounted)

      expect(titles.at(-2)).toBe(`${titles.length - 1}. proposal.finalCheck_statementsTitle`)
      expect(titles.at(-1)).toBe(`${titles.length}. proposal.variableSelection_title`)
    })

    it('prints only the file version for a data source without waves', async () => {
      const mounted = await mountWith(
        configured({
          configuredDataSources: [
            {
              key: 'DIFE',
              formVersion: 1,
              waveSelections: [{ fileId: 'f1', wave: null, version: '1.0.0', variables: ['gender'] }],
            },
          ],
        }),
      )
      expect(mounted.find('[data-testid="print-wave-selection"] h3').text()).toBe(
        'proposal.variableSelection_fileVersion{"version":"1.0.0"}',
      )
    })

    it('prints no such section for an MII application', async () => {
      const mounted = await mountWith(mockProposal)
      expect(mounted.find('[data-testid="print-wave-selection"]').exists()).toBe(false)
      expect(headings(mounted).some((title) => title.includes('variableSelection_title'))).toBe(false)
    })
  })
})
