import type { IBreadcrumb } from '@/types/breadcrumb.interface'
import { CONFIGURED_ONLY_STEPS, CreatPrposalSteps } from '@/types/create-proposal-steps.enum'
import { RouteName } from '@/types/route-name.enum'
import { defineStore } from 'pinia'

interface ILayoutStore {
  breadcrumbs: IBreadcrumb[]
  isSidebarVisible: boolean
  lastDashboard: RouteName
  createProposalSteps: ICreateProposalStep[]
  activeStep: CreatPrposalSteps
  isShoppingListOpen: boolean
  isDatasourceSelected: boolean
  totalRequiredFields: number
  validatedFields: number
  formTouched: boolean
  isRegisteringForm: boolean
  /** The application holds a configured data source; it then shows the guide and final-check pages. */
  isConfiguredApplication: boolean
  /** A guide page is released (FDPG-6); without one, a configured application skips page 2. */
  hasReleasedGuide: boolean
}
export interface ICreateProposalStep {
  step: CreatPrposalSteps
  validation: boolean | null
}

/** How long `scrollToTop` waits for the new step to render before it scrolls. */
export const SCROLL_TO_TOP_DELAY_MS = 100
/** The scroll to the top that has not run yet; shared by every store instance, as there is one page. */
let pendingScrollToTop: ReturnType<typeof setTimeout> | undefined

export const useLayoutStore = defineStore('layout', {
  state: (): ILayoutStore => ({
    breadcrumbs: [],
    isSidebarVisible: false,
    lastDashboard: RouteName.Dashboard,
    createProposalSteps: [
      { step: CreatPrposalSteps.DataSources, validation: null },
      { step: CreatPrposalSteps.Guide, validation: null },
      { step: CreatPrposalSteps.Variables, validation: null },
      { step: CreatPrposalSteps.Casesohort, validation: null },
      { step: CreatPrposalSteps.DataUsage, validation: null },
      { step: CreatPrposalSteps.ProjectDetails, validation: null },
      { step: CreatPrposalSteps.ProjectParticipants, validation: null },
      { step: CreatPrposalSteps.ResearchProject, validation: null },
      { step: CreatPrposalSteps.FinalCheck, validation: null },
    ],
    activeStep: CreatPrposalSteps.DataSources,
    isShoppingListOpen: false,
    isDatasourceSelected: false,
    totalRequiredFields: 0,
    validatedFields: 0,
    formTouched: false,
    isRegisteringForm: false,
    isConfiguredApplication: false,
    hasReleasedGuide: false,
  }),

  actions: {
    setBreadcrumbs(breadcrumbs: IBreadcrumb[]) {
      this.breadcrumbs = breadcrumbs
    },

    setSidebarVisiblity(isVisible: boolean) {
      this.isSidebarVisible = isVisible
    },

    setLastDashboard(lastDashboard: RouteName) {
      this.lastDashboard = lastDashboard
    },
    setActiveStep(step: CreatPrposalSteps) {
      this.activeStep = step
      this.scrollToTop()
    },
    nextStep() {
      const currentIndex = this.filteredSteps.findIndex((s) => s.step === this.activeStep)
      const nextStep = this.filteredSteps[currentIndex + 1]

      if (nextStep) {
        this.activeStep = nextStep.step
        this.scrollToTop()
      }
    },
    prevStep() {
      const currentIndex = this.filteredSteps.findIndex((s) => s.step === this.activeStep)
      const prevStep = this.filteredSteps[currentIndex - 1]

      if (prevStep) {
        this.activeStep = prevStep.step
        this.scrollToTop()
      }
    },
    goToStep(step: CreatPrposalSteps) {
      const targetStep = this.createProposalSteps.find((s) => s.step === step)
      if (targetStep) {
        this.activeStep = targetStep.step
        this.scrollToTop()
      }
    },
    updateStepStatus(step: keyof typeof CreatPrposalSteps, valid: boolean | null) {
      const currentStep = this.createProposalSteps.find((s) => s.step === CreatPrposalSteps[step])
      if (currentStep) {
        currentStep.validation = valid
      }
    },
    resetSteps() {
      this.createProposalSteps.forEach((step) => {
        step.validation = null
      })
      this.activeStep = CreatPrposalSteps.DataSources
    },
    toggleShoppingList() {
      const mainWrapper = document.querySelector('.fdpg-new-proposal-page')
      this.isShoppingListOpen = !this.isShoppingListOpen

      if (mainWrapper) {
        if (this.isShoppingListOpen) {
          mainWrapper.classList.add('shopping-list-open')
        } else {
          setTimeout(() => {
            mainWrapper.classList.remove('shopping-list-open')
          }, 500)
        }
      }
      this.scrollToTop()
    },
    setDatasourceSelected(isSelected: boolean) {
      this.isDatasourceSelected = isSelected
    },
    setTotalRequiredFields(count: number) {
      this.totalRequiredFields = count
    },
    setValidatedFields(count: number) {
      this.validatedFields = count
    },
    /**
     * Scrolls the page to the top once the new step has rendered (100 ms). A newer call replaces a pending one,
     * so only one timer is ever open. The timer may fire after the page, or a test's DOM, is gone: it then does
     * nothing.
     */
    scrollToTop() {
      clearTimeout(pendingScrollToTop)
      pendingScrollToTop = setTimeout(() => {
        pendingScrollToTop = undefined
        if (typeof document === 'undefined') {
          return
        }
        document.getElementById('main-scroll-top')?.scrollTo?.(0, 0)
      }, SCROLL_TO_TOP_DELAY_MS)
    },
    setFormTouched(touched: boolean) {
      this.formTouched = touched
    },
    setIsRegisteringForm(isRegistering: boolean) {
      this.isRegisteringForm = isRegistering
    },
    setIsConfiguredApplication(isConfigured: boolean) {
      this.isConfiguredApplication = isConfigured
    },
    setHasReleasedGuide(hasReleasedGuide: boolean) {
      this.hasReleasedGuide = hasReleasedGuide
    },
  },
  getters: {
    filteredSteps: (state) => {
      // MII and DIfE applications keep today's seven steps.
      const steps = state.isConfiguredApplication
        ? state.createProposalSteps.filter((step) => step.step !== CreatPrposalSteps.Guide || state.hasReleasedGuide)
        : state.createProposalSteps.filter((step) => !CONFIGURED_ONLY_STEPS.includes(step.step))
      if (state.isRegisteringForm) {
        return steps.filter((step) => step.step !== CreatPrposalSteps.Casesohort)
      }
      return steps
    },
  },
})
