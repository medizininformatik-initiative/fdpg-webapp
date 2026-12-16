import { RouteName } from '@/types/route-name.enum'
import { SCROLL_TO_TOP_DELAY_MS, useLayoutStore } from './layout.store'
import { createPinia, setActivePinia } from 'pinia'
import type { IBreadcrumb } from '@/types/breadcrumb.interface'
import { CreatPrposalSteps } from '@/types/create-proposal-steps.enum'

describe('Layout Store', () => {
  // The step actions scroll to the top after a delay. Fake timers keep that timer from firing after this file's
  // DOM is torn down, which Vitest would report as an unhandled error.
  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.clearAllTimers()
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('renders', () => {
    const store = useLayoutStore()
    expect(store).toBeTruthy()
  })

  it('should set Sidebar Visibility', async () => {
    const store = useLayoutStore()
    store.isSidebarVisible = false
    await store.setSidebarVisiblity(true)
    expect(store.isSidebarVisible).toBe(true)
  })

  it('should set last dashboard', async () => {
    const store = useLayoutStore()
    store.lastDashboard = RouteName.Dashboard
    await store.setLastDashboard(RouteName.NoPermission)
    expect(store.lastDashboard).toBe(RouteName.NoPermission)
  })

  it('should set breadcrumbs', async () => {
    const store = useLayoutStore()
    store.breadcrumbs = []
    await store.setBreadcrumbs([{ name: RouteName.NoPermission }] as IBreadcrumb[])
    expect(store.breadcrumbs).toEqual([{ name: RouteName.NoPermission }])
  })
  describe('steps of an application to a configured data source', () => {
    const TODAY = [
      CreatPrposalSteps.DataSources,
      CreatPrposalSteps.Variables,
      CreatPrposalSteps.Casesohort,
      CreatPrposalSteps.DataUsage,
      CreatPrposalSteps.ProjectDetails,
      CreatPrposalSteps.ProjectParticipants,
      CreatPrposalSteps.ResearchProject,
    ]

    it("keeps today's seven steps for MII and DIfE applications", () => {
      const store = useLayoutStore()
      expect(store.filteredSteps.map((s) => s.step)).toEqual(TODAY)
    })

    it('adds the guide as page 2 and the final check as page 9 for a configured application', () => {
      const store = useLayoutStore()
      store.setIsConfiguredApplication(true)
      store.setHasReleasedGuide(true)
      expect(store.filteredSteps.map((s) => s.step)).toEqual([
        CreatPrposalSteps.DataSources,
        CreatPrposalSteps.Guide,
        ...TODAY.slice(1),
        CreatPrposalSteps.FinalCheck,
      ])
    })

    it('skips page 2 while no guide is released, and keeps page 9 (FDPG-6)', () => {
      const store = useLayoutStore()
      store.setIsConfiguredApplication(true)
      expect(store.filteredSteps.map((s) => s.step)).toEqual([...TODAY, CreatPrposalSteps.FinalCheck])

      store.setActiveStep(CreatPrposalSteps.DataSources)
      store.nextStep()
      expect(store.activeStep).toBe(CreatPrposalSteps.Variables)
    })

    it('never shows page 2 for MII and DIfE applications, even with a released guide (FDPG-6)', () => {
      const store = useLayoutStore()
      store.setHasReleasedGuide(true)
      expect(store.filteredSteps.map((s) => s.step)).toEqual(TODAY)
    })

    it('still drops the cohort step for the registering form', () => {
      const store = useLayoutStore()
      store.setIsRegisteringForm(true)
      expect(store.filteredSteps.map((s) => s.step)).toEqual(TODAY.filter((s) => s !== CreatPrposalSteps.Casesohort))
    })

    it('moves an MII application from the last step to nowhere new', () => {
      const store = useLayoutStore()
      store.setActiveStep(CreatPrposalSteps.ResearchProject)
      store.nextStep()
      expect(store.activeStep).toBe(CreatPrposalSteps.ResearchProject)
    })
  })

  describe('scrolling to the top of a new step', () => {
    const addScrollTarget = () => {
      const target = document.createElement('div')
      target.id = 'main-scroll-top'
      target.scrollTo = vi.fn()
      document.body.appendChild(target)
      return target
    }

    it('scrolls the page to the top once the new step has rendered', () => {
      const target = addScrollTarget()
      const store = useLayoutStore()

      store.setActiveStep(CreatPrposalSteps.Variables)
      expect(target.scrollTo).not.toHaveBeenCalled()

      vi.advanceTimersByTime(SCROLL_TO_TOP_DELAY_MS)
      expect(target.scrollTo).toHaveBeenCalledWith(0, 0)
    })

    it('scrolls once for several step changes in a row', () => {
      const target = addScrollTarget()
      const store = useLayoutStore()

      store.setActiveStep(CreatPrposalSteps.Variables)
      store.nextStep()
      store.prevStep()
      vi.advanceTimersByTime(SCROLL_TO_TOP_DELAY_MS)

      expect(target.scrollTo).toHaveBeenCalledTimes(1)
      expect(vi.getTimerCount()).toBe(0)
    })

    it('does nothing when the page has no scroll target', () => {
      const store = useLayoutStore()

      store.goToStep(CreatPrposalSteps.DataUsage)

      expect(() => vi.advanceTimersByTime(SCROLL_TO_TOP_DELAY_MS)).not.toThrow()
      expect(vi.getTimerCount()).toBe(0)
    })
  })
})
