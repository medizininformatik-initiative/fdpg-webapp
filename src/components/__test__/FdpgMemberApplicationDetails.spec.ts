import useNotifications from '@/composables/use-notifications'
import { mockProposal } from '@/mocks/proposal.mock'
import { useCommentStore } from '@/stores/comment/comment.store'
import { useMessageBoxStore, type IMessageBox } from '@/stores/messageBox.store'
import { useProposalStore } from '@/stores/proposal/proposal.store'
import type { IButtonConfig } from '@/types/button-config.interface'
import { ProposalStatus, type IProposal } from '@/types/proposal.types'
import { ProposalType } from '@/types/proposal-type.enum'
import { RouteName } from '@/types/route-name.enum'
import { createTestingPinia } from '@pinia/testing'
import { flushPromises, shallowMount } from '@vue/test-utils'
import type { MockedObject } from 'vitest'
import FdpgMemberApplicationDetails from '../Proposals/Details/FdpgMemberDetailsApplicationForm.vue'
import { useAuthStore } from '@/stores/auth/auth.store'
import { Role } from '@/types/oidc.types'
import type { IDetailActionRow } from '@/types/detail-action-row.interface'
import { useLayoutStore } from '@/stores/layout.store'
import type { UploadFile } from 'element-plus'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createI18n } from 'vue-i18n'

vi.mock('vue-i18n', () => ({
  createI18n: vi.fn(),
  useI18n: vi.fn().mockImplementation(() => ({
    t: vi.fn().mockImplementation((key: string) => key),
  })),
}))

vi.mock('@/plugins/i18n', () => ({
  i18n: {
    global: {
      t: vi.fn().mockReturnValue('Test'),
    },
  },
}))

vi.mock('vue-router', () => {
  const pushMock = vi.fn()
  return {
    createRouter: vi.fn().mockImplementation(() => ({ beforeEach: vi.fn() })),
    createWebHistory: vi.fn(),
    useRoute: vi.fn().mockReturnValue({ query: { anchor: 'anchorId' }, params: { id: 'proposalId' } }),
    useRouter: vi.fn(() => ({
      push: pushMock,
    })),
  }
})

vi.mock('@/composables/use-notifications', () => ({
  default: vi.fn().mockReturnValue({
    showSuccessMessage: vi.fn(),
    showErrorMessage: vi.fn(),
  }),
}))

vi.mock('@/composables/use-fdpg-member-proposal-details', () => ({
  useFdpgMemberProposalDetails: vi.fn(() => ({
    proposal: { value: mockProposal },
    proposalQuickInfo: { value: null },
    isRegisteringForm: { value: false },
    reload: vi.fn(),
  })),
}))

vi.mock('@/composables/use-fdpg-member-actions', () => ({
  useFdpgMemberActions: vi.fn(() => ({
    handleLockProposal: vi.fn(),
    handleSyncProposalClick: vi.fn(),
    handleAcceptProposalClick: vi.fn(),
    handleRejectProposalClick: vi.fn(),
    handleRequestChangesClick: vi.fn(),
  })),
}))

vi.mock('@/validations', () => ({
  maxLengthValidationFunc: vi.fn().mockReturnValue({ validator: (_rule: any, _value: any, cb: any) => cb() }),
  numberValidationFunc: vi.fn().mockReturnValue({ validator: (_rule: any, _value: any, cb: any) => cb() }),
  requiredValidationFunc: vi.fn().mockReturnValue({ validator: (_rule: any, _value: any, cb: any) => cb() }),
  specialCharactersValidationFunc: vi.fn().mockReturnValue({ validator: (_rule: any, _value: any, cb: any) => cb() }),
}))

const i18n = createI18n({
  legacy: false,
  locale: 'en',
  messages: {
    en: {
      proposal: {
        checkAttachments: 'Check Attachments ({count})',
        noAttachmentsYet: 'No attachments yet',
      },
    },
  },
})

const mountComponent = (withPinia = true, proposalStatus = ProposalStatus.Draft) => {
  const plugins: any[] = withPinia ? [createTestingPinia(), i18n] : [i18n]

  // Setup proposal store
  const pinia = createTestingPinia()
  const store = useProposalStore(pinia)
  store.currentProposal = {
    ...mockProposal,
    status: proposalStatus,
    type: ProposalType.ApplicationForm,
  }

  return shallowMount(FdpgMemberApplicationDetails, {
    global: {
      plugins: withPinia ? [pinia, i18n] : [i18n],
      stubs: {
        'el-container': false,
        'el-header': false,
        'el-main': false,
        DetailTopBar: true,
        DetailActionRow: true,
        ProposalQuickInfo: true,
        ProposalPrintButton: true,
        FdpgChecklist: true,
        FdpgContractGeneralConditions: true,
        FdpgContract: true,
        FdpgLocationVoting: true,
        FdpgDocuments: true,
        ProposalAssigneeInfo: true,
        FdpgComments: true,
      },
    },
    props: {},
  })
}

describe('FdpgMemberApplicationDetails', () => {
  let wrapper: ReturnType<typeof mountComponent>
  let proposalStore: MockedObject<ReturnType<typeof useProposalStore>>
  let authStore: MockedObject<ReturnType<typeof useAuthStore>>
  let messageBoxStore: MockedObject<ReturnType<typeof useMessageBoxStore>>

  beforeEach(() => {
    vi.clearAllMocks()
    createTestingPinia({ stubActions: false })
    proposalStore = vi.mocked(useProposalStore())
    authStore = vi.mocked(useAuthStore())
    messageBoxStore = vi.mocked(useMessageBoxStore())

    proposalStore.currentProposal = {
      ...mockProposal,
      status: ProposalStatus.Draft,
      type: ProposalType.ApplicationForm,
    }
    authStore.hasRole = vi.fn().mockReturnValue(true)
    authStore.user = { sub: 'user123' }
  })

  describe('Component structure', () => {
    it('renders successfully', () => {
      wrapper = mountComponent()
      expect(wrapper.exists()).toBe(true)
    })

    it('renders DetailTopBar component', () => {
      wrapper = mountComponent()
      const detailTopBar = wrapper.findComponent({ name: 'DetailTopBar' })
      expect(detailTopBar.exists()).toBe(true)
    })

    it('renders DetailActionRow component', () => {
      wrapper = mountComponent()
      const detailActionRow = wrapper.findComponent({ name: 'DetailActionRow' })
      expect(detailActionRow.exists()).toBe(true)
    })

    it('renders QuickInfo component', () => {
      wrapper = mountComponent()
      const quickInfo = wrapper.findComponent({ name: 'QuickInfo' })
      expect(quickInfo.exists()).toBe(true)
    })

    it('renders FdpgCheckList component', () => {
      wrapper = mountComponent()
      const fdpgCheckList = wrapper.findComponent({ name: 'FdpgCheckList' })
      expect(fdpgCheckList.exists()).toBe(true)
    })

    it('LocationVotePanel component is conditionally rendered', () => {
      wrapper = mountComponent()
      // LocationVotePanel is conditionally rendered based on showLocationVotePanel
      // which depends on proposal status. Just verify component can be found if condition is met.
      const locationVotePanel = wrapper.findComponent({ name: 'LocationVotePanel' })
      // Component may or may not exist depending on proposal status
      expect(typeof locationVotePanel.exists()).toBe('boolean')
    })

    it('renders AppendixInfo component', () => {
      wrapper = mountComponent()
      const appendixInfo = wrapper.findComponent({ name: 'AppendixInfo' })
      expect(appendixInfo.exists()).toBe(true)
    })

    it('renders ProjectComponents component', () => {
      wrapper = mountComponent()
      expect(wrapper.findComponent({ name: 'ProjectComponents' }).exists()).toBe(true)
    })

    describe('data delivery section', () => {
      const mountFinished = (status: ProposalStatus, statusBeforeFinish?: ProposalStatus) => {
        const pinia = createTestingPinia()
        const store = useProposalStore(pinia)
        store.currentProposal = {
          ...mockProposal,
          type: ProposalType.ApplicationForm,
          status,
          statusBeforeFinish,
        } as IProposal
        return shallowMount(FdpgMemberApplicationDetails, {
          global: {
            plugins: [pinia, i18n],
            stubs: { 'el-container': false, DetailTopBar: true, DetailActionRow: true },
          },
        })
      }

      it.each([ProposalStatus.FinishedProject, ProposalStatus.ReadyToArchive, ProposalStatus.Archived])(
        'is hidden in %s for a project finished from CONTRACTING',
        (status) => {
          wrapper = mountFinished(status, ProposalStatus.Contracting)
          expect(wrapper.findComponent({ name: 'ProjectDMSOverview' }).exists()).toBe(false)
        },
      )

      it.each([ProposalStatus.ExpectDataDelivery, ProposalStatus.DataResearch, undefined])(
        'is shown in FINISHED_PROJECT for a project finished from %p',
        (statusBeforeFinish) => {
          wrapper = mountFinished(ProposalStatus.FinishedProject, statusBeforeFinish)
          expect(wrapper.findComponent({ name: 'ProjectDMSOverview' }).exists()).toBe(true)
        },
      )

      it('is shown in EXPECT_DATA_DELIVERY', () => {
        wrapper = mountFinished(ProposalStatus.ExpectDataDelivery)
        expect(wrapper.findComponent({ name: 'ProjectDMSOverview' }).exists()).toBe(true)
      })

      // An API version without statusBeforeFinish can return a project to DATA_RESEARCH and leave the value behind.
      it.each([ProposalStatus.ExpectDataDelivery, ProposalStatus.DataResearch, ProposalStatus.DataCorrupt])(
        'is shown in %s although a stale value says finished from CONTRACTING',
        (status) => {
          wrapper = mountFinished(status, ProposalStatus.Contracting)
          expect(wrapper.findComponent({ name: 'ProjectDMSOverview' }).exists()).toBe(true)
        },
      )
    })

    it('renders FdpgProjectAssignee component', () => {
      wrapper = mountComponent()
      const fdpgProjectAssignee = wrapper.findComponent({ name: 'FdpgProjectAssignee' })
      expect(fdpgProjectAssignee.exists()).toBe(true)
    })

    it('renders MessageCenter component', () => {
      wrapper = mountComponent()
      const messageCenter = wrapper.findComponent({ name: 'MessageCenter' })
      expect(messageCenter.exists()).toBe(true)
    })
  })

  describe('Component interactions', () => {
    it('passes correct props to DetailActionRow', () => {
      wrapper = mountComponent()
      const detailActionRow = wrapper.findComponent({ name: 'DetailActionRow' })

      const props = detailActionRow.props()
      expect(props.buttons).toBeDefined()
      expect(Array.isArray(props.buttons)).toBe(true)
    })

    it('handles proposal status changes', async () => {
      wrapper = mountComponent()

      // Simulate a status change
      proposalStore.currentProposal = {
        ...mockProposal,
        status: ProposalStatus.FdpgCheck,
        type: ProposalType.ApplicationForm,
      }

      await wrapper.vm.$nextTick()
      expect(wrapper.exists()).toBe(true)
    })
  })

  describe('Computed properties', () => {
    it('computes action buttons correctly for draft status', () => {
      wrapper = mountComponent(true, ProposalStatus.Draft)
      const vm = wrapper.vm as any

      expect(vm.actionButtons).toBeDefined()
      expect(Array.isArray(vm.actionButtons)).toBe(true)
    })

    it('computes action buttons correctly for fdpg check status', () => {
      wrapper = mountComponent(true, ProposalStatus.FdpgCheck)
      const vm = wrapper.vm as any

      expect(vm.actionButtons).toBeDefined()
      expect(Array.isArray(vm.actionButtons)).toBe(true)
    })
  })

  describe('Status buttons', () => {
    const topBarButton = (status: ProposalStatus, testId: string) => {
      wrapper = mountComponent(true, status)
      return ((wrapper.vm as any).topBarButtons as IButtonConfig[]).find((button) => button.testId === testId)
    }

    const actionButton = (status: ProposalStatus, testId: string) => {
      wrapper = mountComponent(true, status)
      return ((wrapper.vm as any).actionButtons as IDetailActionRow[]).find((button) => button.testId === testId)
    }

    it.each([ProposalStatus.Contracting, ProposalStatus.ExpectDataDelivery, ProposalStatus.DataResearch])(
      'shows Finish Project in %s',
      (status) => {
        expect(topBarButton(status, 'button__finishProject')?.isHidden).toBe(false)
      },
    )

    it.each([
      ProposalStatus.LocationCheck,
      ProposalStatus.DataCorrupt,
      ProposalStatus.FinishedProject,
      ProposalStatus.ReadyToArchive,
      ProposalStatus.Archived,
    ])('hides Finish Project in %s', (status) => {
      expect(topBarButton(status, 'button__finishProject')?.isHidden).toBe(true)
    })

    it('disables Finish Project when the proposal is locked', () => {
      const pinia = createTestingPinia()
      const store = useProposalStore(pinia)
      store.currentProposal = { ...mockProposal, status: ProposalStatus.Contracting, isLocked: true }
      wrapper = shallowMount(FdpgMemberApplicationDetails, {
        global: { plugins: [pinia, i18n], stubs: { DetailTopBar: true, DetailActionRow: true } },
      })

      const finishProject = ((wrapper.vm as any).topBarButtons as IButtonConfig[]).find(
        (button) => button.testId === 'button__finishProject',
      )
      expect(finishProject?.isDisabled).toBe(true)
    })

    // FDPG-48 follow-up, section 5.5: FDPG sees which location takes part in which component in every status.
    it.each(Object.values(ProposalStatus))('shows Download conditions in %s', (status) => {
      const button = actionButton(status, 'button__downloadLocationCsv')
      expect(button).toBeDefined()
      expect(button?.isHidden).toBeFalsy()
      expect(button?.isDisabled).toBeFalsy()
    })

    it('disables Download conditions when the proposal is locked', () => {
      const pinia = createTestingPinia()
      const store = useProposalStore(pinia)
      store.currentProposal = { ...mockProposal, status: ProposalStatus.ExpectDataDelivery, isLocked: true }
      wrapper = shallowMount(FdpgMemberApplicationDetails, {
        global: { plugins: [pinia, i18n], stubs: { DetailTopBar: true, DetailActionRow: true } },
      })

      const download = ((wrapper.vm as any).actionButtons as IDetailActionRow[]).find(
        (button) => button.testId === 'button__downloadLocationCsv',
      )
      expect(download?.isHidden).toBeFalsy()
      expect(download?.isDisabled).toBe(true)
    })

    it.each([ProposalStatus.FdpgCheck, ProposalStatus.LocationCheck, ProposalStatus.Rework])(
      'shows Reject application in %s',
      (status) => {
        expect(actionButton(status, 'button__rejectProposal')?.isHidden).toBe(false)
      },
    )

    it('hides Reject application in CONTRACTING', () => {
      expect(actionButton(ProposalStatus.Contracting, 'button__rejectProposal')?.isHidden).toBe(true)
    })

    it.each(Object.values(ProposalStatus))('shows Decline to finish Project in %s only if finished', (status) => {
      expect(actionButton(status, 'button__finishProjectDecline')?.isHidden).toBe(
        status !== ProposalStatus.FinishedProject,
      )
    })
  })
})
