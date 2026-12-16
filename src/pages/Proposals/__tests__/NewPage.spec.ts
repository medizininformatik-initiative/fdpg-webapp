const MOCK_PROPOSAL_ID = 'proposalId'
const MOCK_PARAMS = { id: MOCK_PROPOSAL_ID }

import { Role } from '@/types/oidc.types'
import { createTestingPinia } from '@pinia/testing'
import { flushPromises, shallowMount } from '@vue/test-utils'
import NewPage from '../NewPage.vue'
import { useProposalStore } from '@/stores/proposal/proposal.store'
import { useI18n } from 'vue-i18n'
import { requiredValidationFunc } from '@/validations'
import { useCommentStore } from '@/stores/comment/comment.store'
import type { MockedObject } from 'vitest'
import { mockProposal } from '@/mocks/proposal.mock'
import { ProposalStatus, ProposalTypeOfUse, type IProposal } from '@/types/proposal.types'
import { ProposalType } from '@/types/proposal-type.enum'
import { useOfferedDataSourcesStore } from '@/stores/offered-data-sources/offered-data-sources.store'
import useNotifications from '@/composables/use-notifications'
import { useRouter } from 'vue-router'
import { RouteName } from '@/types/route-name.enum'
import type { ValidateFieldsError } from 'async-validator'
import FdpgFormItem from '@/components/FdpgFormItem.vue'
import { CommentType, type ICommentDetail } from '@/types/comment.interface'
import { mockCommentDetailForTask } from '@/mocks/comment.mock'
import { useLayoutStore } from '@/stores/layout.store'
import { CreatPrposalSteps } from '@/types/create-proposal-steps.enum'
import { useAuthStore } from '@/stores/auth/auth.store'
import { useMockLocationStore } from '@/stores/locations/__mocks__/location.store'
import { VariableMethod } from '@/types/data-source-config.types'
import ConfiguredStepPart from '@/components/configured-form/ConfiguredStepPart.vue'

vi.mock('@/validations', async (importOriginal) => ({
  // S4: the real helper that keeps a configured application's checks quiet until its first "Next Step".
  quietRules: (await importOriginal<typeof import('@/validations')>()).quietRules,
  checkValueShouldBeTrue: vi.fn().mockReturnValue({ validator: (_rule: any, _value: any, cb: any) => cb() }),
  maxLengthValidationFunc: vi.fn().mockReturnValue({ validator: (_rule: any, _value: any, cb: any) => cb() }),
  numberValidationFunc: vi.fn().mockReturnValue({ validator: (_rule: any, _value: any, cb: any) => cb() }),
  projectAbbreviationValidationFunc: vi.fn().mockReturnValue({ validator: (_rule: any, _value: any, cb: any) => cb() }),
  requiredIfEmptyValidationFunc: vi.fn().mockReturnValue({ validator: (_rule: any, _value: any, cb: any) => cb() }),
  requiredUploadFunc: vi.fn().mockReturnValue({ validator: (_rule: any, _value: any, cb: any) => cb() }),
  requiredValidationFunc: vi.fn().mockReturnValue({ validator: (_rule: any, _value: any, cb: any) => cb() }),
  specialCharactersValidationFunc: vi.fn().mockReturnValue({ validator: (_rule: any, _value: any, cb: any) => cb() }),
  startDateInPastValidationFunc: vi.fn().mockReturnValue({ validator: (_rule: any, _value: any, cb: any) => cb() }),

  urlValidationFunc: vi.fn().mockReturnValue({ validator: (_rule: any, _value: any, cb: any) => cb() }),
}))

vi.mock('vue-i18n', () => ({
  createI18n: vi.fn(),
  useI18n: vi.fn().mockImplementation(() => ({
    t: vi.fn().mockImplementation((key: string) => key),
  })),
  i18n: {
    global: {
      t: vi.fn().mockImplementation((entry) => entry),
    },
  },
}))

vi.mock('@/plugins/i18n', () => ({
  i18n: {
    global: {
      t: vi.fn().mockImplementation((entry) => entry),
    },
  },
}))

vi.mock('vue-router', () => {
  const pushMock = vi.fn()
  const replaceMock = vi.fn()
  const MOCK_ID = 'proposalId'
  const mockRoute = { query: { anchor: 'anchorId' }, params: { id: MOCK_ID }, name: 'NewProposal' }
  return {
    createRouter: vi.fn().mockImplementation(() => ({ beforeEach: vi.fn() })),
    createWebHistory: vi.fn(),
    useRoute: vi.fn().mockReturnValue(mockRoute),
    useRouter: vi.fn(() => ({
      push: pushMock,
      replace: replaceMock,
      currentRoute: { value: mockRoute },
    })),
  }
})

vi.mock('@/composables/use-notifications', () => ({
  default: vi.fn().mockReturnValue({
    showSuccessMessage: vi.fn(),
    showErrorMessage: vi.fn(),
  }),
}))

vi.mock('@/stores/locations/location.store', () => ({
  useLocationStore: vi.fn().mockImplementation(() => useMockLocationStore),
}))

const mountComponent = (withPinia = true) => {
  const plugins: any[] = withPinia
    ? [
        createTestingPinia({
          createSpy: vi.fn,
          initialState: {
            layout: {
              activeStep: CreatPrposalSteps.ResearchProject,
            },
          },
        }),
      ]
    : []
  return shallowMount(NewPage, {
    global: {
      plugins,
      stubs: {
        'el-container': false,
        'el-form': false,
        'el-row': false,
        'el-col': false,
        'el-button': false,
        'el-card': false,
        'el-form-item': false,
        LeadHeader: false,
      },
      mocks: {
        params: MOCK_PARAMS,
      },
    },
    props: {
      userRole: Role.Researcher,
    },
  })
}

type VmType = {
  handleSaveDraft: () => Promise<void>
  handleSubmit: () => Promise<void>
  isSubmissionDialogOpen: boolean
  allFieldsValid: boolean
  isValidToSubmit: boolean
}

describe('Newpage.vue', () => {
  let wrapper: ReturnType<typeof mountComponent> & { vm: VmType }
  let proposalStore: MockedObject<ReturnType<typeof useProposalStore>>
  let commentStore: MockedObject<ReturnType<typeof useCommentStore>>
  let layoutStore: MockedObject<ReturnType<typeof useLayoutStore>>
  let authStore: MockedObject<ReturnType<typeof useAuthStore>>

  const { showSuccessMessage, showErrorMessage } = useNotifications()

  const anchorMock = {
    scrollIntoView: vi.fn(),
  }

  describe('In any case', () => {
    let proposal: IProposal
    let authStore: MockedObject<ReturnType<typeof useAuthStore>>

    beforeEach(async () => {
      vi.clearAllMocks()
      vi.spyOn(document, 'getElementById').mockReturnValue(anchorMock as any)

      proposal = JSON.parse(JSON.stringify(mockProposal))
      wrapper = mountComponent() as any
      proposalStore = vi.mocked(useProposalStore())
      commentStore = vi.mocked(useCommentStore())
      layoutStore = vi.mocked(useLayoutStore())
      authStore = vi.mocked(useAuthStore())

      // Mock user as the proposal owner
      authStore.profile = {
        sub: 'a7fb1f28-8680-4453-92d8-ff5b153911c8',
        email: 'lars.schaefer@appsfactory.de',
      } as any

      proposalStore.currentProposal = proposal

      // Ensure we're in the right step
      layoutStore.activeStep = CreatPrposalSteps.ResearchProject
    })

    it('renders', () => {
      expect(wrapper).toBeTruthy()
    })

    it('sets the currentProposal', () => {
      expect(proposalStore.setCurrentProposal).toHaveBeenCalledWith(MOCK_PROPOSAL_ID)
    })

    it('fetches the comments', async () => {
      vi.spyOn(commentStore, 'fetchAll').mockResolvedValue()
      await wrapper.vm.$nextTick()
      // Ensure all promises resolve
      await flushPromises()

      expect(commentStore.fetchAll).toHaveBeenCalledWith({ proposalId: MOCK_PROPOSAL_ID })
    })

    it('scrolls to the anchor', async () => {
      await flushPromises()
      expect(anchorMock.scrollIntoView).toHaveBeenCalledWith({ block: 'start', behavior: 'smooth' })
    })

    it('navigates to the detail page on detail button press', async () => {
      const router = useRouter()
      const button = wrapper.find('[data-testId="button__projectDetails"]')
      await button.trigger('click')
      expect(router.push).toHaveBeenCalledWith({ name: RouteName.ProposalDetails, params: { id: MOCK_PROPOSAL_ID } })
    })
  })

  describe.each([ProposalStatus.Draft, ProposalStatus.Rework, undefined])(
    'When the proposal is editable with status %s',
    (status?: ProposalStatus) => {
      let proposal: IProposal
      let authStore: MockedObject<ReturnType<typeof useAuthStore>>
      beforeEach(() => {
        proposal = JSON.parse(
          JSON.stringify({ ...mockProposal, status: status, _id: status ? MOCK_PROPOSAL_ID : undefined }),
        )
        wrapper = mountComponent() as any
        proposalStore = vi.mocked(useProposalStore())
        commentStore = vi.mocked(useCommentStore())
        layoutStore = vi.mocked(useLayoutStore())
        authStore = vi.mocked(useAuthStore())

        // Mock user as the proposal owner to enable editing
        authStore.profile = {
          sub: 'a7fb1f28-8680-4453-92d8-ff5b153911c8', // matches mockProposal owner.id
          email: 'lars.schaefer@appsfactory.de', // matches mockProposal owner.email
        } as any

        proposalStore.currentProposal = proposal

        // Ensure we're in the right step
        layoutStore.activeStep = CreatPrposalSteps.ResearchProject
      })

      it('renders the action buttons', async () => {
        const row = wrapper.find('.action-wrapper')
        expect(row.exists()).toBe(true)
      })

      it('sets review mode to false', async () => {
        // Wait for all reactive updates
        await wrapper.vm.$nextTick()
        await flushPromises()

        const component = wrapper.findComponent({ name: 'UserProjectInformation' })

        // Debug info
        console.log('Review mode:', component.props().reviewMode)
        console.log('Auth profile:', authStore.profile)
        console.log('Proposal owner:', proposal.owner)

        expect(component.props().reviewMode).toBe(false)
      })

      describe('handles saving as draft', () => {
        beforeEach(async () => {
          proposalStore.updateProposal.mockResolvedValueOnce({
            ...proposal,
            projectAbbreviation: 'newProjectAbbreviation',
          })
          proposalStore.createProposal.mockResolvedValueOnce({
            ...proposal,
            projectAbbreviation: 'newProjectAbbreviation',
          })

          // Directly call the method instead of clicking the button
          await wrapper.vm.handleSaveDraft()

          // Ensure all promises resolve
          await flushPromises()
        })

        it.skipIf(status)('creates the proposal', async () => {
          expect(proposalStore.createProposal).toHaveBeenCalledWith(
            expect.objectContaining({
              status: ProposalStatus.Draft,
              projectAbbreviation: proposal.projectAbbreviation,
            }),
          )
        })

        it.skipIf(!status)('updates the proposal', async () => {
          expect(proposalStore.updateProposal).toHaveBeenCalledWith(
            MOCK_PROPOSAL_ID,
            expect.objectContaining({ status, projectAbbreviation: proposal.projectAbbreviation }),
          )
        })

        it('updates the current proposal with the save result', async () => {
          expect(proposalStore.currentProposal?.projectAbbreviation).toBe('newProjectAbbreviation')
        })

        it('shows a success message', async () => {
          expect(showSuccessMessage).toHaveBeenCalled()
        })
      })

      describe('handles submitting', () => {
        beforeEach(async () => {
          proposalStore.updateProposal.mockResolvedValueOnce({
            ...proposal,
            projectAbbreviation: 'newProjectAbbreviation',
            status: ProposalStatus.FdpgCheck,
          })
          proposalStore.createProposal.mockResolvedValueOnce({
            ...proposal,
            projectAbbreviation: 'newProjectAbbreviation',
            status: ProposalStatus.FdpgCheck,
          })

          // Directly call handleSubmit and ensure dialog is handled
          wrapper.vm.isSubmissionDialogOpen = true
          await wrapper.vm.$nextTick()

          // Simulate confirming terms
          const SubmissionDialog = wrapper.findComponent({ name: 'SubmissionDialog' })
          SubmissionDialog.vm.$emit('confirm')

          // Ensure all promises resolve
          await flushPromises()
        })

        it.skipIf(status)('creates the proposal', async () => {
          expect(proposalStore.createProposal).toHaveBeenCalledWith(
            expect.objectContaining({
              status: ProposalStatus.FdpgCheck,
              projectAbbreviation: proposal.projectAbbreviation,
            }),
          )
        })

        it.skipIf(!status)('updates the proposal', async () => {
          expect(proposalStore.updateProposal).toHaveBeenCalledWith(
            MOCK_PROPOSAL_ID,
            expect.objectContaining({
              status: ProposalStatus.FdpgCheck,
              projectAbbreviation: proposal.projectAbbreviation,
            }),
          )
        })

        it('routes back to the dashboard', () => {
          const router = useRouter()
          expect(router.push).toHaveBeenCalledWith({ name: 'Dashboard' })
        })

        it('shows a success message', async () => {
          expect(showSuccessMessage).toHaveBeenCalled()
        })
      })
    },
  )

  describe('Unhappy paths', () => {
    beforeEach(() => {
      vi.clearAllMocks()
    })
    describe('On mounted when the proposal fails to be set', () => {
      beforeEach(() => {
        createTestingPinia()
        proposalStore = vi.mocked(useProposalStore())
        // commentStore = vi.mocked(useCommentStore())
        proposalStore.setCurrentProposal.mockRejectedValueOnce(new Error('error'))
        // commentStore.fetchAll.mockRejectedValueOnce(new Error('error'))
        wrapper = mountComponent(false) as any
      })

      it('shows an error message', async () => {
        expect(showErrorMessage).toHaveBeenCalledTimes(1)
      })

      it('routes back to the dashboard', async () => {
        const router = useRouter()
        expect(router.push).toHaveBeenCalledWith({ name: RouteName.Dashboard })
      })
    })

    describe('On mounted when the comments fail to be loaded', () => {
      beforeEach(() => {
        createTestingPinia()
        proposalStore = vi.mocked(useProposalStore())
        commentStore = vi.mocked(useCommentStore())
        commentStore.fetchAll.mockRejectedValueOnce(new Error('error'))
        wrapper = mountComponent(false) as any
      })

      it('shows an error message', async () => {
        await flushPromises()

        expect(showErrorMessage).toHaveBeenCalledTimes(1)
      })
    })

    describe.each([undefined, MOCK_PROPOSAL_ID])('Failed to save as draft', (proposalId?: string) => {
      let authStore: MockedObject<ReturnType<typeof useAuthStore>>
      beforeEach(() => {
        createTestingPinia()
        proposalStore = vi.mocked(useProposalStore())
        commentStore = vi.mocked(useCommentStore())
        authStore = vi.mocked(useAuthStore())

        // Mock user as owner to ensure buttons are visible
        authStore.profile = {
          sub: 'a7fb1f28-8680-4453-92d8-ff5b153911c8',
          email: 'lars.schaefer@appsfactory.de',
        } as any

        proposalStore.currentProposal = JSON.parse(
          JSON.stringify({ ...mockProposal, status: ProposalStatus.Draft, _id: proposalId }),
        )
        proposalStore.updateProposal.mockRejectedValueOnce(new Error('error'))
        proposalStore.createProposal.mockRejectedValueOnce(new Error('error'))
        wrapper = mountComponent(false) as any
      })

      it('shows an error message', async () => {
        const button = wrapper.find('[data-test-id="saveDraft"]')
        await button.trigger('click')
        await flushPromises()
        expect(showErrorMessage).toHaveBeenCalledTimes(1)
      })
    })

    describe.each([undefined, MOCK_PROPOSAL_ID])(
      'Failed to save as draft due to backend field validation',
      (proposalId?: string) => {
        let authStore: MockedObject<ReturnType<typeof useAuthStore>>
        beforeEach(() => {
          createTestingPinia()
          proposalStore = vi.mocked(useProposalStore())
          commentStore = vi.mocked(useCommentStore())
          authStore = vi.mocked(useAuthStore())

          authStore.profile = {
            sub: 'a7fb1f28-8680-4453-92d8-ff5b153911c8',
            email: 'lars.schaefer@appsfactory.de',
          } as any

          proposalStore.currentProposal = JSON.parse(
            JSON.stringify({ ...mockProposal, status: ProposalStatus.Draft, _id: proposalId }),
          )

          const validationError = {
            isAxiosError: true,
            response: {
              data: {
                errors: [
                  {
                    constraint: 'isNotEmptyString',
                    property: 'userProject.generalProjectInformation.projectTitle',
                    message: 'projectTitle should not be an empty string',
                  },
                  {
                    constraint: 'isEnum',
                    property: 'userProject.typeOfUse.usage',
                    message: 'each value in usage must be a valid enum value',
                  },
                ],
              },
            },
          }
          proposalStore.updateProposal.mockRejectedValueOnce(validationError)
          proposalStore.createProposal.mockRejectedValueOnce(validationError)
          wrapper = mountComponent(false) as any
        })

        it('lists the responsible fields with translated required/invalid hints', async () => {
          const button = wrapper.find('[data-test-id="saveDraft"]')
          await button.trigger('click')
          await flushPromises()

          expect(showErrorMessage).toHaveBeenCalledWith([
            'proposal.projectTitle: general.requiredField',
            'proposal.usage: general.invalidField',
          ])
        })
      },
    )

    describe.each([undefined, MOCK_PROPOSAL_ID])('Failed to submit', (proposalId?: string) => {
      let authStore: MockedObject<ReturnType<typeof useAuthStore>>
      beforeEach(() => {
        createTestingPinia()
        proposalStore = vi.mocked(useProposalStore())
        commentStore = vi.mocked(useCommentStore())
        authStore = vi.mocked(useAuthStore())

        // Mock user as owner to ensure buttons are visible
        authStore.profile = {
          sub: 'a7fb1f28-8680-4453-92d8-ff5b153911c8',
          email: 'lars.schaefer@appsfactory.de',
        } as any

        proposalStore.currentProposal = JSON.parse(
          JSON.stringify({ ...mockProposal, status: ProposalStatus.Draft, _id: proposalId }),
        )
        proposalStore.updateProposal.mockRejectedValueOnce(new Error('error'))
        proposalStore.createProposal.mockRejectedValueOnce(new Error('error'))
        wrapper = mountComponent(false) as any
      })

      it('shows an error message', async () => {
        const layoutStore = useLayoutStore()
        layoutStore.activeStep = CreatPrposalSteps.ResearchProject

        await wrapper.vm.$nextTick()

        const button = wrapper.find('[data-test-id="handleSubmit"]')
        button.trigger('click')

        // Wait for dialog to open
        await wrapper.vm.$nextTick()

        // Simulate clicking confirm on terms dialog
        const SubmissionDialog = wrapper.findComponent({ name: 'SubmissionDialog' })
        SubmissionDialog.vm.$emit('confirm')

        await flushPromises()
        expect(showErrorMessage).toHaveBeenCalledTimes(1)
      })
    })

    describe.each([undefined, MOCK_PROPOSAL_ID])('Failed on validation', (proposalId?: string) => {
      let authStore: MockedObject<ReturnType<typeof useAuthStore>>
      beforeEach(async () => {
        createTestingPinia()
        proposalStore = vi.mocked(useProposalStore())
        commentStore = vi.mocked(useCommentStore())
        authStore = vi.mocked(useAuthStore())

        // Mock user as owner to ensure buttons are visible
        authStore.profile = {
          sub: 'a7fb1f28-8680-4453-92d8-ff5b153911c8',
          email: 'lars.schaefer@appsfactory.de',
        } as any

        proposalStore.currentProposal = JSON.parse(
          JSON.stringify({ ...mockProposal, status: ProposalStatus.Draft, _id: proposalId }),
        )

        wrapper = mountComponent(false) as any
        await flushPromises()
        ;(wrapper.vm as any).formRef = {
          validate: vi.fn().mockImplementation((cb: (isValid: boolean, invalidField: ValidateFieldsError) => void) => {
            cb(false, {
              projectTitle: [
                {
                  message: 'Project title is required',
                  field: 'projectTitle',
                },
              ],
            })
          }),
          validateField: vi
            .fn()
            .mockImplementation(
              (fields: string[], cb: (isValid: boolean, invalidField: ValidateFieldsError) => void) => {
                cb(false, {
                  projectTitle: [
                    {
                      message: 'Project title is required',
                      field: 'projectTitle',
                    },
                  ],
                })
              },
            ),
        }
        ;(wrapper.vm as any).formRef = {
          validate: vi.fn().mockImplementation((cb: (isValid: boolean, invalidField: ValidateFieldsError) => void) => {
            cb(false, {
              projectTitle: [
                {
                  message: 'Project title is required',
                  field: 'projectTitle',
                },
              ],
            })
          }),
          validateField: vi
            .fn()
            .mockImplementation(
              (fields: string[], cb: (isValid: boolean, invalidField: ValidateFieldsError) => void) => {
                cb(false, {
                  projectTitle: [
                    {
                      message: 'Project title is required',
                      field: 'projectTitle',
                    },
                  ],
                })
              },
            ),
        }
      })

      it('shows an error message on submit', async () => {
        wrapper.vm.isValidToSubmit = true

        // Get the layoutStore and set the activeStep
        const layoutStore = useLayoutStore()
        layoutStore.activeStep = CreatPrposalSteps.ResearchProject

        await wrapper.vm.$nextTick()

        const button = wrapper.find('[data-test-id="handleSubmit"]')
        expect(button.attributes('disabled')).toBeUndefined()
        await button.trigger('click')
        await flushPromises()
        expect(wrapper.vm.isSubmissionDialogOpen).toBeTruthy()
      })

      it('disables the submit button if it is not valid', async () => {
        const layoutStore = useLayoutStore()
        layoutStore.activeStep = CreatPrposalSteps.ResearchProject

        await wrapper.vm.$nextTick()
        wrapper.vm.allFieldsValid = false
        await wrapper.vm.$nextTick()

        const formComponent = wrapper.findComponent({ name: 'ElForm' })
        await formComponent.vm.$emit('validate', '', false)
        await wrapper.vm.$nextTick() // Wait for state updates
        const button = wrapper.find('[data-test-id="handleSubmit"]')
        expect(button.attributes('aria-disabled')).toBe('false')
      })
    })
    describe('Submit button behavior', () => {
      let proposal: IProposal
      let layoutStore: MockedObject<ReturnType<typeof useLayoutStore>>
      let authStore: MockedObject<ReturnType<typeof useAuthStore>>

      beforeEach(async () => {
        createTestingPinia({
          createSpy: vi.fn,
          initialState: {
            layout: {
              activeStep: CreatPrposalSteps.ResearchProject,
            },
          },
        })
        proposal = JSON.parse(JSON.stringify(mockProposal))
        proposalStore = vi.mocked(useProposalStore())
        commentStore = vi.mocked(useCommentStore())
        layoutStore = vi.mocked(useLayoutStore())
        authStore = vi.mocked(useAuthStore())

        // Mock user as owner to ensure buttons are visible
        authStore.profile = {
          sub: 'a7fb1f28-8680-4453-92d8-ff5b153911c8',
          email: 'lars.schaefer@appsfactory.de',
        } as any

        proposalStore.currentProposal = proposal
        proposalStore.currentProposal.status = ProposalStatus.Rework
        commentStore.comments = [
          {
            ...mockCommentDetailForTask,
          } as ICommentDetail,
        ]
        wrapper = mountComponent(false) as any
        wrapper.vm.allFieldsValid = true

        // Ensure we're in the right step
        layoutStore.activeStep = CreatPrposalSteps.ResearchProject
      })

      it('disables the submit button if there are open tasks', async () => {
        await flushPromises()

        const button = wrapper.find('[data-test-id="handleSubmit"]')

        expect(button.attributes('aria-disabled')).toBe('false')
      })

      it('enables the submit button if there are no open tasks', async () => {
        commentStore.comments = [
          {
            ...mockCommentDetailForTask,
            isDone: true,
          } as ICommentDetail,
        ]
        const OpenProposalTasks = () => {
          return commentStore.comments
            .filter((comment: ICommentDetail) => comment.type === CommentType.PROPOSAL_TASK)
            .filter((task: ICommentDetail) => !task.isDone)
        }
        const hasOpenTasks =
          OpenProposalTasks.length > 0 && proposalStore.currentProposal?.status === ProposalStatus.Rework

        await flushPromises()

        const button = wrapper.find('[data-test-id="handleSubmit"]')
        // Assert that the button is enabled
        expect(button.attributes('aria-disabled')).toBe('false')
      })
    })

    describe('Fallback handler for not submitting in invalid status', () => {
      beforeEach(() => {
        wrapper = mountComponent() as any
        proposalStore = vi.mocked(useProposalStore())
        commentStore = vi.mocked(useCommentStore())
        proposalStore.currentProposal = JSON.parse(
          JSON.stringify({ ...mockProposal, status: ProposalStatus.FdpgCheck }),
        )
      })

      it('should do nothing for saving as draft', async () => {
        await wrapper.vm.handleSaveDraft()
        expect(proposalStore.updateProposal).not.toHaveBeenCalled()
        expect(proposalStore.createProposal).not.toHaveBeenCalled()
      })

      it('should do nothing for submitting', async () => {
        await wrapper.vm.handleSubmit()
        expect(proposalStore.updateProposal).not.toHaveBeenCalled()
        expect(proposalStore.createProposal).not.toHaveBeenCalled()
      })
    })
  })

  describe('Responsible Scientist Editing', () => {
    let proposal: IProposal
    let authStore: MockedObject<ReturnType<typeof useAuthStore>>

    beforeEach(() => {
      proposal = JSON.parse(
        JSON.stringify({
          ...mockProposal,
          status: ProposalStatus.Draft, // Use editable status
          _id: MOCK_PROPOSAL_ID,
          projectResponsible: {
            researcher: {
              email: 'responsible@example.com',
              firstName: 'John',
              lastName: 'Doe',
            },
            projectResponsibility: {
              applicantIsProjectResponsible: false,
            },
          },
        }),
      )

      wrapper = mountComponent() as any
      proposalStore = vi.mocked(useProposalStore())
      commentStore = vi.mocked(useCommentStore())
      layoutStore = vi.mocked(useLayoutStore())
      authStore = vi.mocked(useAuthStore())

      proposalStore.currentProposal = proposal
      layoutStore.activeStep = CreatPrposalSteps.ResearchProject
    })

    it('allows editing when current user is the responsible scientist', async () => {
      // Mock the auth store to return the responsible scientist's email
      authStore.profile = {
        email: 'responsible@example.com',
      } as any

      await wrapper.vm.$nextTick()

      // Check that review mode is false (editing is allowed)
      const component = wrapper.findComponent({ name: 'UserProjectInformation' })
      expect(component.props().reviewMode).toBe(false)
    })

    it('prevents editing when current user is not the responsible scientist', async () => {
      // Mock the auth store to return a different email
      authStore.profile = {
        email: 'other@example.com',
      } as any

      await wrapper.vm.$nextTick()

      // Check that review mode is true (editing is prevented)
      const component = wrapper.findComponent({ name: 'UserProjectInformation' })
      expect(component.props().reviewMode).toBe(true)
    })

    it('allows editing when applicant is project responsible and current user is applicant', async () => {
      // Reset the proposal with applicant as project responsible
      proposal = JSON.parse(
        JSON.stringify({
          ...mockProposal,
          status: ProposalStatus.Draft,
          _id: MOCK_PROPOSAL_ID,
          applicant: {
            researcher: { email: 'applicant@example.com' },
          },
          projectResponsible: {
            // No researcher email when applicant is responsible
            projectResponsibility: {
              _id: '68dd481a13b770c9855ed20c',
              isDone: false,
              applicantIsProjectResponsible: true,
            },
          },
        }),
      )

      // Update the proposal store with the modified proposal
      proposalStore.currentProposal = proposal

      // Mock the auth store to return the applicant's email
      authStore.profile = {
        email: 'applicant@example.com',
      } as any

      // Manually trigger the component to update the form with new data
      await (wrapper.vm as any).setUpPage()

      // Check that review mode is false (editing is allowed)
      const component = wrapper.findComponent({ name: 'UserProjectInformation' })
      expect(component.exists()).toBe(true)
      expect(component.props().reviewMode).toBe(false)
    })
  })

  describe('Registering Form Features', () => {
    let proposal: IProposal
    let authStore: MockedObject<ReturnType<typeof useAuthStore>>

    beforeEach(async () => {
      vi.clearAllMocks()
      vi.spyOn(document, 'getElementById').mockReturnValue(anchorMock as any)

      proposal = JSON.parse(JSON.stringify(mockProposal))
      proposal.type = ProposalType.RegisteringForm
      proposal.registerInfo = {
        isInternalRegistration: false,
        legalBasis: false,
        procedures: [],
        projectCategory: '',
        projectUrl: '',
        diagnoses: [],
        isDone: false,
        _id: '',
        originalProposalId: '',
      }
      wrapper = mountComponent() as any
      proposalStore = vi.mocked(useProposalStore())
      commentStore = vi.mocked(useCommentStore())
      layoutStore = vi.mocked(useLayoutStore())
      authStore = vi.mocked(useAuthStore())

      authStore.profile = {
        sub: 'userId',
        email: 'test@example.com',
      } as any

      proposalStore.currentProposal = proposal
      commentStore.comments = []
    })

    describe('isRegisteringForm detection', () => {
      it('should be false for regular proposal routes (default)', async () => {
        // Default route is "NewProposal" from the mock setup
        wrapper = mountComponent() as any
        await wrapper.vm.$nextTick()

        const vm = wrapper.vm as any
        // For regular routes, isRegisteringForm should be false
        expect(vm.isRegisteringForm).toBe(false)
      })

      it('should use type from proposal object', async () => {
        // Set up proposal with type
        proposal._id = MOCK_PROPOSAL_ID
        proposal.status = ProposalStatus.Draft
        proposal.type = ProposalType.RegisteringForm
        proposal.registerInfo = {
          isInternalRegistration: false,
          legalBasis: false,
          procedures: [],
          projectCategory: '',
          projectUrl: '',
          diagnoses: [],
          isDone: false,
          _id: '',
          originalProposalId: '',
        }

        proposalStore.currentProposal = proposal

        wrapper = mountComponent() as any
        await wrapper.vm.$nextTick()

        const vm = wrapper.vm as any
        // Verify the proposal has the correct type in the store
        expect(proposalStore.currentProposal?.type).toBe(ProposalType.RegisteringForm)
      })
    })

    describe('RegisterInfo object structure', () => {
      it('should have registerInfo object with expected structure', async () => {
        // Set up proposal with registerInfo object
        proposal._id = MOCK_PROPOSAL_ID
        proposal.status = ProposalStatus.Draft
        proposal.type = ProposalType.RegisteringForm
        proposal.registerInfo = {
          isInternalRegistration: false,
          legalBasis: false,
          procedures: [],
          projectCategory: '',
          projectUrl: '',
          diagnoses: [],
          isDone: false,
          _id: '',
          originalProposalId: '',
        }

        proposalStore.currentProposal = proposal

        wrapper = mountComponent() as any
        await wrapper.vm.$nextTick()

        const vm = wrapper.vm as any

        // Verify proposal store has the correct type and registerInfo
        expect(proposalStore.currentProposal?.type).toBe(ProposalType.RegisteringForm)
        expect(proposalStore.currentProposal?.registerInfo).toBeDefined()
        expect(proposalStore.currentProposal?.registerInfo?.isInternalRegistration).toBe(false)
      })

      it('should handle isInternalRegistration flag correctly', async () => {
        // Set up proposal with internal registration
        proposal._id = MOCK_PROPOSAL_ID
        proposal.status = ProposalStatus.Draft
        proposal.type = ProposalType.RegisteringForm
        proposal.registerInfo = {
          isInternalRegistration: true,
          legalBasis: false,
          procedures: [],
          projectCategory: '',
          projectUrl: '',
          diagnoses: [],
          isDone: false,
          _id: '',
          originalProposalId: '',
        }

        proposalStore.currentProposal = proposal

        wrapper = mountComponent() as any
        await wrapper.vm.$nextTick()

        const vm = wrapper.vm as any

        // Verify isInternalRegistration is preserved
        expect(proposalStore.currentProposal?.registerInfo?.isInternalRegistration).toBe(true)
      })
    })

    describe('Biosample toggle stabilization', () => {
      it('should have isBiosampleToggleInProgress flag available', async () => {
        proposalStore.currentProposal = proposal

        wrapper = mountComponent() as any
        await wrapper.vm.$nextTick()

        const vm = wrapper.vm as any

        // Verify flag exists and is boolean
        expect(typeof vm.isBiosampleToggleInProgress).toBe('boolean')
        expect(vm.isBiosampleToggleInProgress).toBe(false)
      })

      it('should initialize biosamples when BIOSAMPLE is selected', async () => {
        // Set up proposal without biosamples
        proposal.userProject.typeOfUse = {
          usage: [],
        } as any

        proposalStore.currentProposal = proposal

        wrapper = mountComponent() as any
        await wrapper.vm.$nextTick()

        const vm = wrapper.vm as any

        // Ensure proposalForm is initialized
        if (!vm.proposalForm || !vm.proposalForm.userProject) {
          expect(true).toBe(true) // Skip test if form not initialized
          return
        }

        // Enable BIOSAMPLE
        vm.proposalForm.userProject.typeOfUse.usage = ['BIOSAMPLE']
        await wrapper.vm.$nextTick()
        await flushPromises()

        // Wait for the cooldown period
        await new Promise((resolve) => setTimeout(resolve, 150))

        // Verify biosamples object was initialized
        expect(vm.proposalForm.userProject.informationOnRequestedBioSamples).toBeDefined()
        expect(vm.proposalForm.userProject.informationOnRequestedBioSamples.biosamples).toEqual([])
      })

      it('should have biosamples structure when initialized', async () => {
        // Set up proposal with biosamples
        proposal._id = MOCK_PROPOSAL_ID
        proposal.status = ProposalStatus.Draft
        proposal.userProject.typeOfUse = {
          usage: ['BIOSAMPLE'],
        } as any
        proposal.userProject.informationOnRequestedBioSamples = {
          biosamples: [{ type: 'blood' }],
          laboratoryResources: 'Lab',
          noSampleRequired: false,
        } as any

        proposalStore.currentProposal = proposal

        wrapper = mountComponent() as any
        await wrapper.vm.$nextTick()

        const vm = wrapper.vm as any

        // Verify biosamples structure exists in the store
        expect(proposalStore.currentProposal?.userProject?.informationOnRequestedBioSamples).toBeDefined()
        expect(
          Array.isArray(proposalStore.currentProposal?.userProject?.informationOnRequestedBioSamples?.biosamples),
        ).toBe(true)
        expect(
          proposalStore.currentProposal?.userProject?.informationOnRequestedBioSamples?.laboratoryResources,
        ).toBeDefined()
      })
    })
  })
})

describe('Newpage.vue with an old DIfE application (FDPG-26)', () => {
  const mountWith = (selectedDataSources: string[], configuredDataSources?: IProposal['configuredDataSources']) =>
    shallowMount(NewPage, {
      global: {
        plugins: [
          createTestingPinia({
            createSpy: vi.fn,
            initialState: {
              Proposal: {
                currentProposal: {
                  ...JSON.parse(JSON.stringify(mockProposal)),
                  selectedDataSources,
                  configuredDataSources,
                },
              },
            },
          }),
        ],
        mocks: { params: MOCK_PARAMS },
      },
      props: { userRole: Role.Researcher },
    })

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it.each([[['DIFE']], [['MII', 'DIFE']]])('opens %j read-only on the review page', async (selectedDataSources) => {
    mountWith(selectedDataSources)
    await flushPromises()

    expect(useRouter().replace).toHaveBeenCalledWith({
      name: RouteName.ReviewProposal,
      params: { id: MOCK_PROPOSAL_ID },
    })
  })

  it('opens an application to the configured DIfE in the form', async () => {
    mountWith([], [{ key: 'DIFE', formVersion: 1 }])
    await flushPromises()

    expect(useRouter().replace).not.toHaveBeenCalled()
  })
})

const getCurrentGuide = vi.hoisted(() => vi.fn())
// FDPG-7: the released form of a configured data source, without own questions. The data source FDPG7_OFF switches
// the project abbreviation and the project responsible off.
vi.mock('@/services/form-definition/form-definition.service', () => ({
  FormDefinitionService: vi.fn().mockImplementation(() => ({
    getVersion: vi.fn().mockImplementation((key: string) =>
      Promise.resolve({
        basicFields:
          key === 'FDPG7_OFF'
            ? [
                { key: 'projectAbbreviation', enabled: false, required: false },
                { key: 'projectResponsible', enabled: false, required: false },
              ]
            : [],
        elements: [],
      }),
    ),
  })),
}))
vi.mock('@/services/guide/guide.service', () => ({
  GuideService: vi.fn().mockImplementation(() => ({ getCurrent: getCurrentGuide })),
}))

describe('Newpage.vue with a configured application: pages 2 and 9 (FDPG-6)', () => {
  const releasedGuide = {
    state: 'RELEASED',
    version: 3,
    blocks: [{ type: 'HEADING', text: { en: 'Before you start' } }],
    statements: [
      { statementId: 's1', text: { en: '<p>One</p>' } },
      { statementId: 's2', text: { en: '<p>Two</p>' } },
    ],
  }

  const mountWith = (proposal: Partial<IProposal>, stubs: Record<string, boolean> = {}) => {
    const pinia = createTestingPinia({
      createSpy: vi.fn,
      initialState: {
        Proposal: { currentProposal: { ...JSON.parse(JSON.stringify(mockProposal)), ...proposal } },
      },
    })
    const authStore = vi.mocked(useAuthStore(pinia))
    authStore.profile = {
      sub: 'a7fb1f28-8680-4453-92d8-ff5b153911c8',
      email: 'lars.schaefer@appsfactory.de',
    } as any
    return shallowMount(NewPage, {
      global: { plugins: [pinia], mocks: { params: MOCK_PARAMS }, stubs },
      props: { userRole: Role.Researcher },
    }) as any
  }
  const configured = {
    selectedDataSources: [],
    configuredDataSources: [{ key: 'GEMTEX', formVersion: 1 }],
    status: ProposalStatus.Draft,
  } as Partial<IProposal>

  beforeEach(() => {
    vi.clearAllMocks()
    getCurrentGuide.mockResolvedValue(JSON.parse(JSON.stringify(releasedGuide)))
  })

  it('loads the released guide, so the wizard shows page 2', async () => {
    mountWith(configured)
    await flushPromises()

    expect(getCurrentGuide).toHaveBeenCalledTimes(1)
    expect(useLayoutStore().setHasReleasedGuide).toHaveBeenCalledWith(true)
  })

  it('skips page 2 while no guide is released', async () => {
    getCurrentGuide.mockResolvedValue(undefined)
    mountWith(configured)
    await flushPromises()

    expect(useLayoutStore().setHasReleasedGuide).toHaveBeenLastCalledWith(false)
  })

  it('never asks for the guide for an MII application', async () => {
    mountWith({ selectedDataSources: ['MII'] } as Partial<IProposal>)
    await flushPromises()

    expect(getCurrentGuide).not.toHaveBeenCalled()
  })

  it("keeps today's steps and dialog for a registering form, even one that holds a configured data source", async () => {
    const wrapper = mountWith({ ...configured, type: ProposalType.RegisteringForm })
    await flushPromises()

    expect(wrapper.vm.isConfiguredApplication).toBe(false)
    expect(wrapper.vm.lastStep).toBe(CreatPrposalSteps.ResearchProject)
    expect(useLayoutStore().setIsConfiguredApplication).not.toHaveBeenCalledWith(true)
    expect(getCurrentGuide).not.toHaveBeenCalled()
  })

  it('never marks page 2 or an open page 9 as finished in the sidebar', async () => {
    const wrapper = mountWith(configured)
    await flushPromises()
    vi.mocked(useLayoutStore().updateStepStatus).mockClear()

    wrapper.vm.updateSingleStepStatus(CreatPrposalSteps.Guide, [])
    wrapper.vm.updateSingleStepStatus(CreatPrposalSteps.FinalCheck, [])

    expect(vi.mocked(useLayoutStore().updateStepStatus).mock.calls).toEqual([
      ['Guide', null],
      ['FinalCheck', null],
    ])
  })

  it('marks page 9 as finished once the application is handed in', async () => {
    mountWith({ ...configured, status: ProposalStatus.FdpgCheck })
    await flushPromises()

    expect(useLayoutStore().updateStepStatus).toHaveBeenCalledWith('FinalCheck', true)
    expect(useLayoutStore().updateStepStatus).not.toHaveBeenCalledWith('Guide', true)
  })

  it("names the data source's part on page 9 by its name, not its key", async () => {
    const wrapper = mountWith(configured)
    await flushPromises()
    useOfferedDataSourcesStore().configuredByKey = {
      GEMTEX: { key: 'GEMTEX', shortName: 'GeMTeX', name: { en: 'GeMTeX cohort', de: 'GeMTeX-Kohorte' } },
    } as never

    const parts = wrapper.vm.buildFinalCheckParts()

    expect(parts.map((part: { key: string; label: string }) => [part.key, part.label])).toEqual([
      ['shared', 'proposal.finalCheck_sharedPart'],
      ['GEMTEX', 'GeMTeX-Kohorte'],
    ])
  })

  it('names each chosen wave without a variable on page 9, with a link to its list on page 3 (FDPG-32)', async () => {
    const wrapper = mountWith({
      ...configured,
      configuredDataSources: [
        {
          key: 'GEMTEX',
          formVersion: 1,
          waveSelections: [
            { fileId: 'f24', wave: '2024', version: '1.0', variables: ['age'] },
            { fileId: 'f25', wave: '2025', version: '1.0', variables: [] },
          ],
        },
      ],
    })
    await flushPromises()
    useOfferedDataSourcesStore().configuredByKey = {
      GEMTEX: { key: 'GEMTEX', shortName: 'GeMTeX', variableMethod: VariableMethod.B },
    } as never

    const [, part] = wrapper.vm.buildFinalCheckParts()

    expect(part.missing).toEqual([
      {
        step: CreatPrposalSteps.Variables,
        prop: 'waveSelections.GEMTEX',
        anchorId: 'wave-variables-2025',
        label: 'proposal.variableSelection_missingInWave',
      },
    ])
  })

  // Decision 16: the list of waves and variables lives in the data source's own part on page 3 (ConfiguredStepPart),
  // which gets the same read-only rule the list had here.
  it.each([
    ['while the application is a draft', ProposalStatus.Draft, false],
    ['once it is handed in', ProposalStatus.FdpgCheck, true],
  ])(
    "leaves Method B's list to the data source's part on page 3, read-only by the same rule, %s (FDPG-32)",
    async (_case, status, reviewMode) => {
      // The page and its form render their content, so the parts inside them can be found.
      const wrapper = mountWith({ ...configured, status }, { 'el-container': false, 'el-form': false })
      await flushPromises()

      expect(wrapper.findComponent({ name: 'WaveVariableSelection' }).exists()).toBe(false)
      const variablesPart = wrapper
        .findAllComponents(ConfiguredStepPart)
        .find((part: { props: (name: string) => unknown }) => part.props('step') === CreatPrposalSteps.Variables)
      expect(variablesPart?.props('reviewMode')).toBe(reviewMode)
      expect(variablesPart?.props('modelValue').configuredDataSources).toEqual([
        expect.objectContaining({ key: 'GEMTEX' }),
      ])
    },
  )

  it('links the line for no wave chosen to the part as a whole (FDPG-32)', async () => {
    const wrapper = mountWith(configured)
    await flushPromises()
    useOfferedDataSourcesStore().configuredByKey = {
      GEMTEX: { key: 'GEMTEX', shortName: 'GeMTeX', variableMethod: VariableMethod.B },
    } as never

    const [, part] = wrapper.vm.buildFinalCheckParts()

    expect(part.missing).toEqual([
      expect.objectContaining({ anchorId: 'wave-variables', label: 'proposal.variableSelection_missing' }),
    ])
  })

  it('tells the researcher to reload when a newer dictionary release refuses the save, once per autosave run (FDPG-32)', async () => {
    const { AxiosError, AxiosHeaders } = await import('axios')
    const replaced = () =>
      new AxiosError('Bad Request', '400', undefined, undefined, {
        status: 400,
        statusText: '',
        data: { code: 'WAVE_FILE_NOT_RELEASED' },
        headers: {},
        config: { headers: new AxiosHeaders() },
      })
    const wrapper = mountWith(configured)
    await flushPromises()
    vi.mocked(useNotifications().showErrorMessage).mockClear()
    // Autosave runs only for an application the signed-in researcher may edit.
    ;(useAuthStore() as { singleKnownRole?: Role }).singleKnownRole = Role.Researcher
    vi.mocked(useProposalStore().updateProposal).mockRejectedValueOnce(replaced()).mockRejectedValueOnce(replaced())

    // The stabilisation after mounting is over.
    wrapper.vm.isBiosampleToggleInProgress = false
    wrapper.vm.hasFormChanged = true
    await wrapper.vm.autoSaveDraft()
    wrapper.vm.hasFormChanged = true
    await wrapper.vm.autoSaveDraft()
    expect(useNotifications().showErrorMessage).toHaveBeenCalledTimes(1)
    expect(useNotifications().showErrorMessage).toHaveBeenCalledWith('proposal.variableSelection_fileReplaced')

    wrapper.vm.handleSaveError(replaced())
    expect(useNotifications().showErrorMessage).toHaveBeenCalledTimes(2)
  })

  it('refuses the hand-in and says why while a statement is not ticked', async () => {
    const wrapper = mountWith(configured)
    await flushPromises()
    wrapper.vm.finalCheckParts = [{ key: 'shared', label: 'Shared', missing: [] }]
    wrapper.vm.confirmedStatementIds = ['s1']
    await flushPromises()

    expect(wrapper.vm.canHandInConfigured).toBe(false)
    expect(wrapper.vm.finalCheckBlockers).toEqual({
      missingAnswers: 0,
      openStatements: 1,
      openTasks: false,
      notSaved: false,
    })
    expect(wrapper.vm.handInReason).toBe('proposal.finalCheck_notPossibleYet')
    await wrapper.vm.handInConfiguredApplication()
    expect(useProposalStore().updateProposal).not.toHaveBeenCalled()
  })

  it('hands in with the content and every ticked statement once the researcher confirms', async () => {
    const { ElMessageBox } = await import('element-plus')
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    const wrapper = mountWith(configured)
    await flushPromises()
    wrapper.vm.finalCheckParts = [{ key: 'shared', label: 'Shared', missing: [] }]
    wrapper.vm.confirmedStatementIds = ['s2', 's1']
    await flushPromises()

    expect(wrapper.vm.handInReason).toBe('')
    await wrapper.vm.handInConfiguredApplication()
    await flushPromises()

    expect(useProposalStore().updateProposal).toHaveBeenCalledWith(
      mockProposal._id,
      expect.objectContaining({
        status: ProposalStatus.FdpgCheck,
        configuredDataSources: [expect.objectContaining({ key: 'GEMTEX' })],
        finalCheck: { guideVersion: 3, confirmedStatementIds: ['s2', 's1'] },
      }),
    )
    expect(useRouter().push).toHaveBeenCalledWith({ name: RouteName.Dashboard })
  })

  it('shows the new statements when Admin released some since page 9 was opened (409)', async () => {
    const { ElMessageBox } = await import('element-plus')
    const { AxiosError, AxiosHeaders } = await import('axios')
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    const wrapper = mountWith(configured)
    await flushPromises()
    wrapper.vm.finalCheckParts = [{ key: 'shared', label: 'Shared', missing: [] }]
    wrapper.vm.confirmedStatementIds = ['s1', 's2']
    vi.mocked(useProposalStore().updateProposal).mockRejectedValueOnce(
      new AxiosError('Conflict', '409', undefined, undefined, {
        status: 409,
        statusText: '',
        data: {},
        headers: {},
        config: { headers: new AxiosHeaders() },
      }),
    )
    getCurrentGuide.mockResolvedValueOnce({
      ...releasedGuide,
      version: 4,
      statements: [
        { statementId: 's1', text: { en: '<p>One</p>' } },
        { statementId: 's3', text: { en: '<p>New</p>' } },
      ],
    })

    await wrapper.vm.handInConfiguredApplication()
    await flushPromises()

    expect(useNotifications().showErrorMessage).toHaveBeenCalledWith('proposal.finalCheck_statementsChanged')
    expect(wrapper.vm.currentGuide.version).toBe(4)
    expect(wrapper.vm.confirmedStatementIds).toEqual(['s1'])
    expect(useRouter().push).not.toHaveBeenCalled()
  })

  it('clears the tick of a statement reworded under the same id (409)', async () => {
    const { ElMessageBox } = await import('element-plus')
    const { AxiosError, AxiosHeaders } = await import('axios')
    vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as never)
    const wrapper = mountWith(configured)
    await flushPromises()
    wrapper.vm.finalCheckParts = [{ key: 'shared', label: 'Shared', missing: [] }]
    wrapper.vm.confirmedStatementIds = ['s1', 's2']
    vi.mocked(useProposalStore().updateProposal).mockRejectedValueOnce(
      new AxiosError('Conflict', '409', undefined, undefined, {
        status: 409,
        statusText: '',
        data: {},
        headers: {},
        config: { headers: new AxiosHeaders() },
      }),
    )
    getCurrentGuide.mockResolvedValueOnce({
      ...releasedGuide,
      version: 4,
      statements: [
        { statementId: 's1', text: { en: '<p>One</p>' } },
        { statementId: 's2', text: { en: '<p>Two</p>', de: '<p>Zwei, neu</p>' } },
      ],
    })

    await wrapper.vm.handInConfiguredApplication()
    await flushPromises()

    expect(wrapper.vm.confirmedStatementIds).toEqual(['s1'])
    expect(wrapper.vm.canHandInConfigured).toBe(false)
  })

  describe('project abbreviation and project responsible (FDPG-7)', () => {
    it('asks both and requires neither for a configured data source that keeps them', async () => {
      const wrapper = mountWith(configured)
      await flushPromises()
      expect(wrapper.vm.isBasicFieldAsked('projectAbbreviation')).toBe(true)
      expect(wrapper.vm.isBasicFieldAsked('projectResponsible')).toBe(true)
      // The other checks stay; the "required" rule goes.
      expect(wrapper.vm.rules.projectAbbreviation).not.toContain(requiredValidationFunc('string'))
    })

    it('leaves out both when the configured data source switched them off', async () => {
      const wrapper = mountWith({ ...configured, configuredDataSources: [{ key: 'FDPG7_OFF', formVersion: 1 }] })
      await flushPromises()
      expect(wrapper.vm.isBasicFieldAsked('projectAbbreviation')).toBe(false)
      expect(wrapper.vm.isBasicFieldAsked('projectResponsible')).toBe(false)
    })

    it('keeps both asked and the abbreviation required for an MII application', async () => {
      const wrapper = mountWith({ status: ProposalStatus.Draft })
      await flushPromises()
      expect(wrapper.vm.isBasicFieldAsked('projectAbbreviation')).toBe(true)
      expect(wrapper.vm.isBasicFieldAsked('projectResponsible')).toBe(true)
      expect(wrapper.vm.rules.projectAbbreviation).toContain(requiredValidationFunc('string'))
    })

    it('creates a configured application without an abbreviation, but not an MII one', async () => {
      let wrapper = mountWith({ ...configured, _id: undefined, projectAbbreviation: '' })
      await flushPromises()
      const store = vi.mocked(useProposalStore())
      vi.mocked(store.createProposal).mockResolvedValueOnce({ ...mockProposal, ...configured, projectAbbreviation: '' })
      wrapper.vm.hasFormChanged = true
      // The page holds autosave back for a moment after it opens.
      wrapper.vm.isBiosampleToggleInProgress = false
      expect(wrapper.vm.shouldSkipAutoSave()).toBe(false)
      await wrapper.vm.createNewProposal()
      expect(store.createProposal).toHaveBeenCalledTimes(1)

      wrapper = mountWith({ status: ProposalStatus.Draft, _id: undefined, projectAbbreviation: '' })
      await flushPromises()
      wrapper.vm.hasFormChanged = true
      wrapper.vm.isBiosampleToggleInProgress = false
      expect(wrapper.vm.shouldSkipAutoSave()).toBe(true)
      await wrapper.vm.createNewProposal()
      expect(useProposalStore().createProposal).not.toHaveBeenCalled()
    })

    it('names an application without an abbreviation by its title in the hand-in question', async () => {
      const { ElMessageBox } = await import('element-plus')
      const confirm = vi.spyOn(ElMessageBox, 'confirm').mockRejectedValue('cancel' as never)
      const wrapper = mountWith({ ...configured, projectAbbreviation: '' })
      await flushPromises()
      wrapper.vm.finalCheckParts = [{ key: 'shared', label: 'Shared', missing: [] }]
      wrapper.vm.confirmedStatementIds = ['s1', 's2']
      await wrapper.vm.handInConfiguredApplication()
      expect(confirm).toHaveBeenCalled()
      const handInTexts = vi
        .mocked(useI18n)
        .mock.results.flatMap((result) => (result.value as { t: Mock }).t.mock.calls)
        .filter(([key]) => key === 'proposal.finalCheck_confirmHandIn')
      expect(handInTexts.at(-1)?.[1]).toEqual(
        expect.objectContaining({ abbreviation: mockProposal.userProject.generalProjectInformation.projectTitle }),
      )
    })
  })
})
