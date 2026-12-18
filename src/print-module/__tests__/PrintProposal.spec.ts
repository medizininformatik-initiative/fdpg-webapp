import { flushPromises, shallowMount, type VueWrapper } from '@vue/test-utils'
import PrintProposal from '../pages/PrintProposal.vue'
import { mockProposal } from '@/mocks/proposal.mock'
import { mockDataPrivacyTexts } from '@/mocks/data-privacy.mock'
import ConfiguredPartSummary from '@/components/configured-form/ConfiguredPartSummary.vue'
import { overviewSection } from '@/constants/print-structure/overview-section'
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

  describe("a configured data source's own part (review finding B4)", () => {
    const form = {
      basicFields: [
        { key: 'projectAbbreviation', enabled: false, required: false },
        { key: 'projectResponsible', enabled: false, required: false },
        { key: 'projectDuration', enabled: false, required: false },
        { key: 'keywords', enabled: true, required: false },
      ],
      elements: [{ fieldId: 'q1', page: 4, order: 0, type: 'SHORT_TEXT', label: { en: 'Cohort' } }],
      variables: {},
    }
    const printPart = {
      key: 'GEMTEX',
      formVersion: 2,
      shortName: 'GeMTeX',
      variableMethod: 'A',
      form,
      variableFileName: 'marked.csv',
    }
    const configured = (parts: unknown[] = [printPart]) => ({
      ...JSON.parse(JSON.stringify(mockProposal)),
      selectedDataSources: [],
      configuredDataSources: [{ key: 'GEMTEX', formVersion: 2, answers: { q1: 'Cohort A' }, variableText: 'Age' }],
      printConfiguredParts: parts,
    })
    const mountWith = async (data: unknown) => {
      ;(window as any).data = data
      const mounted = shallowMount(PrintProposal, { global: { plugins: [], stubs: [] } })
      await flushPromises()
      return mounted
    }
    const headings = (mounted: VueWrapper<any>) => mounted.findAll('h2').map((h2) => h2.text().replace(/\s+/g, ' '))
    const termKeys = (card: any) => card.terms.map((term: any) => term.definitions?.[0]?.[0]?.key)

    it('prints each part with the answers the application holds, numbered right before data privacy', async () => {
      const mounted = await mountWith(configured())
      const summary = mounted.findComponent(ConfiguredPartSummary)

      expect(summary.props('parts')).toEqual([{ ...printPart, answers: { q1: 'Cohort A' }, variableText: 'Age' }])
      const privacy = headings(mounted).find((title) => title.endsWith('proposal.dataPrivacy'))!
      expect(privacy).toBe(`${summary.props('numberFrom') + 1}. proposal.dataPrivacy`)
      // The part, a stub here, follows today's last section.
      const titles = headings(mounted)
      const lastSection = titles[titles.indexOf(privacy) - 1]
      expect(lastSection?.startsWith(`${summary.props('numberFrom') - 1}. `)).toBe(true)
    })

    it('leaves out the basic fields the data source switched off', async () => {
      const mounted = await mountWith(configured())

      const overviewKeys = mounted.vm.overviewCards.flatMap(termKeys)
      expect(overviewKeys).not.toContain('projectAbbreviation')
      expect(overviewKeys).toContain('proposalId')
      expect(headings(mounted).some((title) => title.endsWith('proposal.projectResponsible'))).toBe(false)
      const userProject = mounted.vm.sections.find((section: any) => section.key === 'userProject')
      const general = userProject.mapping.find((card: any) => card.key === 'generalProjectInformation')
      expect(termKeys(general)).not.toContain('projectDuration')
      expect(termKeys(general)).toContain('keywords')
    })

    it('hides nothing when the form could not be read', async () => {
      const mounted = await mountWith(configured([{ ...printPart, form: undefined }]))
      expect(mounted.vm.overviewCards).toEqual(overviewSection.mapping)
      expect(mounted.findComponent(ConfiguredPartSummary).exists()).toBe(true)
    })

    it("prints none of MII's parts, also when a researcher who holds MII downloads it", async () => {
      ;(window as any).dataSources = ['MII']
      const mounted = await mountWith(configured())
      const vm = mounted.vm as any

      const titles = headings(mounted)
      expect(titles.some((title) => title.endsWith('proposal.informationOnTheRequestedData'))).toBe(false)
      expect(titles.some((title) => title.endsWith('proposal.selectedBioSamples'))).toBe(false)
      const userProject = vm.sections.find((section: any) => section.key === 'userProject')
      const visible = userProject.mapping.filter((card: any) => !card.shouldHide)
      const cardKeys = visible.map((card: any) => card.key)
      expect(cardKeys).not.toContain('plannedPublication')
      expect(cardKeys).not.toContain('ethicVote')
      // 18 December 2026: an empty "6.3. Art der Nutzung"; the configured part holds the answer.
      expect(cardKeys).not.toContain('typeOfUse')
      const details = userProject.mapping.find((card: any) => card.key === 'projectDetails')
      const shown = details.terms.filter((term: any) => !term.shouldHide).map((term: any) => term.label)
      expect(shown).not.toContain('proposal.biometric')
      expect(shown).not.toContain('proposal.simpleProjectDescription')
      expect(shown).toContain('proposal.literature')
      ;(window as any).dataSources = undefined
    })

    it("still prints MII's parts of an MII application for a researcher who holds MII", async () => {
      ;(window as any).dataSources = ['MII']
      const mounted = await mountWith(mockProposal)
      const vm = mounted.vm as any

      expect(headings(mounted).some((title) => title.endsWith('proposal.informationOnTheRequestedData'))).toBe(true)
      const userProject = vm.sections.find((section: any) => section.key === 'userProject')
      const details = userProject.mapping.find((card: any) => card.key === 'projectDetails')
      const shown = details.terms.filter((term: any) => !term.shouldHide).map((term: any) => term.label)
      expect(shown).toEqual(expect.arrayContaining(['proposal.biometric', 'proposal.simpleProjectDescription']))
      expect(
        userProject.mapping
          .filter((card: any) => card.key === 'plannedPublication')
          .every((card: any) => !card.shouldHide),
      ).toBe(true)
      expect(userProject.mapping.find((card: any) => card.key === 'typeOfUse').shouldHide).toBeFalsy()
      ;(window as any).dataSources = undefined
    })

    it('prints an MII application exactly as today', async () => {
      const mounted = await mountWith(mockProposal)

      expect(mounted.findComponent(ConfiguredPartSummary).exists()).toBe(false)
      expect(mounted.vm.overviewCards).toEqual(overviewSection.mapping)
      expect(mounted.vm.sections).toEqual(mounted.vm.allSections)
      const titles = headings(mounted)
      const privacyIndex = titles.findIndex((title) => title.endsWith('proposal.dataPrivacy'))
      expect(titles[privacyIndex]).toBe(`${privacyIndex + 1}. proposal.dataPrivacy`)
    })
  })
})
