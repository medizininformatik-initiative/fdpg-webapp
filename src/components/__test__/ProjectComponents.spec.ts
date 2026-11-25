import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createTestingPinia } from '@pinia/testing'
import ElementPlus from 'element-plus'
import { AxiosError, type AxiosResponse } from 'axios'
import ProjectComponents from '@/components/ProjectComponents.vue'
import { useProposalStore } from '@/stores/proposal/proposal.store'
import { BadRequestError } from '@/types/bad-request-error.enum'
import { Role } from '@/types/oidc.types'
import { ProposalStatus, type IProjectComponent, type IProposal } from '@/types/proposal.types'

const showErrorMessage = vi.fn()
const showSuccessMessage = vi.fn()
vi.mock('@/composables/use-notifications', () => ({
  default: () => ({ showErrorMessage, showSuccessMessage, showInfoMessage: vi.fn() }),
}))

vi.mock('vue-i18n', () => ({
  useI18n: vi.fn(() => ({ t: (key: string) => key })),
}))

const ID_A = 'component-a'
const ID_B = 'component-b'
const ID_C = 'component-c'

const storedList = (): IProjectComponent[] => [
  { _id: ID_A, name: 'Analyzes are distributed', crossedOut: false },
  { _id: ID_B, name: 'Biosamples', crossedOut: false },
  { _id: ID_C, name: 'Old analysis', crossedOut: true },
]

interface ISetupOptions {
  role?: Role
  status?: ProposalStatus
  isLocked?: boolean
  projectComponents?: IProjectComponent[]
}

// UKL ticked A in its conditional approval, so A cannot be removed. Nobody ticked B or C.
const setup = ({
  role = Role.FdpgMember,
  status = ProposalStatus.LocationCheck,
  isLocked = false,
  projectComponents = storedList(),
}: ISetupOptions = {}) => {
  const proposal = {
    _id: 'proposal-id',
    status,
    isLocked,
    projectComponents,
    conditionalApprovals: [{ location: 'UKL', projectComponentIds: [ID_A] }],
    uacApprovals: [{ location: 'UKT' }],
  } as unknown as IProposal

  const wrapper = mount(ProjectComponents, {
    global: {
      plugins: [
        ElementPlus,
        createTestingPinia({
          createSpy: vi.fn,
          initialState: { auth: { singleKnownRole: role }, Proposal: { currentProposal: proposal } },
          // The real role check; every other action is a spy.
          stubActions: (actionName, store) => !(store.$id === 'auth' && actionName === 'hasFdpgLevelPermissions'),
        }),
      ],
    },
  })

  return { wrapper, proposalStore: useProposalStore() }
}

const byTestId = (wrapper: VueWrapper, testId: string) => wrapper.find(`[data-testId="${testId}"]`)
const rowInputs = (wrapper: VueWrapper) => wrapper.findAll('.project-components-row input')

const openEditor = async (wrapper: VueWrapper) => {
  await byTestId(wrapper, 'button__project-components__edit').trigger('click')
}

const apiError = (code: string) =>
  new AxiosError('Bad Request', '400', undefined, undefined, {
    status: 400,
    data: { errors: [{ code }] },
  } as AxiosResponse)

describe('ProjectComponents.vue', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('read-only view', () => {
    it('lists the names as stored and strikes through crossed-out entries', () => {
      const { wrapper } = setup({ role: Role.Researcher })

      expect(byTestId(wrapper, 'project-component__0').text()).toBe('Analyzes are distributed')
      expect(byTestId(wrapper, 'project-component__1').text()).toBe('Biosamples')
      const crossedOut = byTestId(wrapper, 'project-component__2')
      expect(crossedOut.find('s').text()).toBe('Old analysis')
      expect(crossedOut.find('.visually-hidden').text()).toBe('(proposal.projectComponentsCrossedOutLabel)')
    })

    it.each([Role.DizMember, Role.UacMember, Role.Researcher, Role.DataManagementOffice])(
      'shows %s the list without the edit button',
      (role) => {
        const { wrapper } = setup({ role, status: ProposalStatus.Contracting })

        expect(byTestId(wrapper, 'project-components').exists()).toBe(true)
        expect(byTestId(wrapper, 'button__project-components__edit').exists()).toBe(false)
      },
    )

    it('is hidden when the list is empty and the user cannot edit', () => {
      const { wrapper } = setup({ role: Role.Researcher, projectComponents: [] })

      expect(byTestId(wrapper, 'project-components').exists()).toBe(false)
    })

    it('is hidden for FDPG when the list is empty outside LOCATION_CHECK and CONTRACTING', () => {
      const { wrapper } = setup({ status: ProposalStatus.ExpectDataDelivery, projectComponents: [] })

      expect(byTestId(wrapper, 'project-components').exists()).toBe(false)
    })

    it('shows FDPG the empty text in LOCATION_CHECK when there is no entry', () => {
      const { wrapper } = setup({ projectComponents: [] })

      expect(byTestId(wrapper, 'project-components__empty').text()).toBe('proposal.projectComponentsEmpty')
      expect(byTestId(wrapper, 'button__project-components__edit').exists()).toBe(true)
    })
  })

  describe('edit button', () => {
    it.each([
      [Role.FdpgMember, ProposalStatus.LocationCheck],
      [Role.FdpgMember, ProposalStatus.Contracting],
      [Role.DataSourceMember, ProposalStatus.LocationCheck],
      [Role.DataSourceMember, ProposalStatus.Contracting],
    ])('is shown to %s in %s', (role, status) => {
      const { wrapper } = setup({ role, status })

      expect(byTestId(wrapper, 'button__project-components__edit').attributes('aria-label')).toBe(
        'proposal.projectComponentsEdit',
      )
    })

    it.each([ProposalStatus.FdpgCheck, ProposalStatus.ExpectDataDelivery, ProposalStatus.Draft])(
      'is not shown in %s',
      (status) => {
        const { wrapper } = setup({ status })

        expect(byTestId(wrapper, 'button__project-components__edit').exists()).toBe(false)
      },
    )

    it('is not shown while the proposal is locked', () => {
      const { wrapper } = setup({ isLocked: true })

      expect(byTestId(wrapper, 'button__project-components__edit').exists()).toBe(false)
    })
  })

  describe('editor', () => {
    it('offers cross out but no remove for a ticked entry, remove for unticked ones, and restore for a crossed-out one', async () => {
      const { wrapper } = setup()
      await openEditor(wrapper)

      expect(byTestId(wrapper, 'button__project-component__cross-out__0').exists()).toBe(true)
      expect(byTestId(wrapper, 'button__project-component__remove__0').exists()).toBe(false)

      expect(byTestId(wrapper, 'button__project-component__remove__1').exists()).toBe(true)
      expect(byTestId(wrapper, 'button__project-component__cross-out__1').exists()).toBe(false)

      // C is crossed out without ticks: it can be restored or removed.
      expect(byTestId(wrapper, 'button__project-component__restore__2').exists()).toBe(true)
      expect(byTestId(wrapper, 'button__project-component__remove__2').exists()).toBe(true)
      expect(wrapper.text()).toContain('proposal.projectComponentsEditInfo')
    })

    it('crosses out and restores a ticked entry', async () => {
      const { wrapper } = setup()
      await openEditor(wrapper)

      await byTestId(wrapper, 'button__project-component__cross-out__0').trigger('click')
      expect(byTestId(wrapper, 'button__project-component__restore__0').exists()).toBe(true)

      await byTestId(wrapper, 'button__project-component__restore__0').trigger('click')
      expect(byTestId(wrapper, 'button__project-component__cross-out__0').exists()).toBe(true)
    })

    it('adds, renames, removes and saves the trimmed list', async () => {
      const { wrapper, proposalStore } = setup()
      await openEditor(wrapper)

      await rowInputs(wrapper)[0].setValue('  Distributed analysis  ')
      await byTestId(wrapper, 'button__project-component__remove__1').trigger('click')
      await byTestId(wrapper, 'button__project-components__add').trigger('click')
      await rowInputs(wrapper)[2].setValue(' Sub-analysis ')
      await byTestId(wrapper, 'button__project-components__save').trigger('click')
      await flushPromises()

      expect(proposalStore.updateProjectComponents).toHaveBeenCalledWith('proposal-id', [
        { _id: ID_A, name: 'Distributed analysis', crossedOut: false },
        { _id: ID_C, name: 'Old analysis', crossedOut: true },
        { name: 'Sub-analysis', crossedOut: false },
      ])
      expect(showSuccessMessage).toHaveBeenCalled()
      expect(byTestId(wrapper, 'project-components__editor').exists()).toBe(false)
    })

    it('drops the copy on cancel', async () => {
      const { wrapper, proposalStore } = setup()
      await openEditor(wrapper)

      await rowInputs(wrapper)[0].setValue('Changed')
      await byTestId(wrapper, 'button__project-components__cancel').trigger('click')

      expect(byTestId(wrapper, 'project-component__0').text()).toBe('Analyzes are distributed')
      expect(proposalStore.updateProjectComponents).not.toHaveBeenCalled()
    })

    it('limits the list to 30 entries', async () => {
      const thirty = Array.from({ length: 30 }, (_, index) => ({
        _id: `id-${index}`,
        name: `Entry ${index}`,
        crossedOut: false,
      }))
      const { wrapper } = setup({ projectComponents: thirty })
      await openEditor(wrapper)

      expect(byTestId(wrapper, 'button__project-components__add').attributes('disabled')).toBeDefined()
    })

    describe('checks before saving', () => {
      it('requires a name', async () => {
        const { wrapper, proposalStore } = setup()
        await openEditor(wrapper)

        await byTestId(wrapper, 'button__project-components__add').trigger('click')
        await rowInputs(wrapper)[3].setValue('   ')
        await byTestId(wrapper, 'button__project-components__save').trigger('click')
        await flushPromises()

        expect(byTestId(wrapper, 'error__project-component__3').text()).toBe('proposal.projectComponentsNameRequired')
        expect(proposalStore.updateProjectComponents).not.toHaveBeenCalled()
      })

      it('refuses a duplicate name, ignoring case and spaces', async () => {
        const { wrapper, proposalStore } = setup()
        await openEditor(wrapper)

        await byTestId(wrapper, 'button__project-components__add').trigger('click')
        await rowInputs(wrapper)[3].setValue('  BIOSAMPLES ')
        await byTestId(wrapper, 'button__project-components__save').trigger('click')
        await flushPromises()

        expect(byTestId(wrapper, 'error__project-component__3').text()).toBe('proposal.projectComponentsNameDuplicate')
        expect(proposalStore.updateProjectComponents).not.toHaveBeenCalled()
      })

      it('requires one entry that is not crossed out', async () => {
        const { wrapper, proposalStore } = setup()
        await openEditor(wrapper)

        await byTestId(wrapper, 'button__project-component__cross-out__0').trigger('click')
        await byTestId(wrapper, 'button__project-component__remove__1').trigger('click')
        await byTestId(wrapper, 'button__project-components__save').trigger('click')
        await flushPromises()

        expect(byTestId(wrapper, 'error__project-components').text()).toBe(
          'proposal.projectComponentsOneActiveRequired',
        )
        expect(proposalStore.updateProjectComponents).not.toHaveBeenCalled()
      })

      it('allows at most 30 entries', async () => {
        const { wrapper, proposalStore } = setup()
        await openEditor(wrapper)
        const vm = wrapper.findComponent(ProjectComponents).vm as unknown as {
          rows: { key: number; name: string; crossedOut: boolean }[]
        }
        vm.rows.push(
          ...Array.from({ length: 28 }, (_, index) => ({ key: 100 + index, name: `New ${index}`, crossedOut: false })),
        )
        await wrapper.vm.$nextTick()

        await byTestId(wrapper, 'button__project-components__save').trigger('click')
        await flushPromises()

        expect(byTestId(wrapper, 'error__project-components').text()).toBe('proposal.projectComponentsMaxCount')
        expect(proposalStore.updateProjectComponents).not.toHaveBeenCalled()
      })
    })

    it('reloads the proposal when the API reports that the list changed in the meantime', async () => {
      const { wrapper, proposalStore } = setup()
      vi.mocked(proposalStore.updateProjectComponents).mockRejectedValueOnce(
        apiError(BadRequestError.ProjectComponentsInvalid),
      )
      await openEditor(wrapper)

      await byTestId(wrapper, 'button__project-components__save').trigger('click')
      await flushPromises()

      expect(showErrorMessage).toHaveBeenCalledWith('proposal.projectComponentsChangedMeanwhile')
      expect(proposalStore.setCurrentProposal).toHaveBeenCalledWith('proposal-id')
      expect(byTestId(wrapper, 'project-components__editor').exists()).toBe(false)
    })

    it('keeps the editor open on any other error', async () => {
      const { wrapper, proposalStore } = setup()
      vi.mocked(proposalStore.updateProjectComponents).mockRejectedValueOnce(new Error('network'))
      await openEditor(wrapper)

      await byTestId(wrapper, 'button__project-components__save').trigger('click')
      await flushPromises()

      expect(showErrorMessage).toHaveBeenCalledWith('general.failedToUpdateData')
      expect(proposalStore.setCurrentProposal).not.toHaveBeenCalled()
      expect(byTestId(wrapper, 'project-components__editor').exists()).toBe(true)
    })

    it('closes when the proposal gets locked', async () => {
      const { wrapper, proposalStore } = setup()
      await openEditor(wrapper)

      proposalStore.currentProposal = { ...proposalStore.currentProposal, isLocked: true } as IProposal
      await flushPromises()

      expect(byTestId(wrapper, 'project-components__editor').exists()).toBe(false)
    })
  })
})
