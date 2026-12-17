import { createTestingPinia } from '@pinia/testing'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useFdpgApplicationForm } from '@/composables/use-fdpg-application-form'
import { useProposalStore } from '@/stores/proposal/proposal.store'
import { useMessageBoxStore } from '@/stores/messageBox.store'
import { mockProposal } from '@/mocks/proposal.mock'
import { transformForm } from '@/utils/form-transform'
import { DeliveryInfoStatus, ProposalStatus, type IDeliveryInfo, type IProposal } from '@/types/proposal.types'
import en from '@/locales/en.json'
import de from '@/locales/de.json'

vi.mock('vue-i18n', () => ({
  createI18n: vi.fn(),
  useI18n: vi.fn(() => ({
    t: (key: string, params?: Record<string, unknown>) => (params ? `${key} ${JSON.stringify(params)}` : key),
  })),
}))

vi.mock('@/plugins/i18n', () => ({
  i18n: { global: { t: vi.fn((key: string) => key) } },
}))

vi.mock('vue-router', () => ({
  createRouter: vi.fn(() => ({ beforeEach: vi.fn() })),
  createWebHistory: vi.fn(),
  useRouter: vi.fn(() => ({ push: vi.fn() })),
}))

const delivery = (name: string, status: DeliveryInfoStatus) => ({ name, status }) as IDeliveryInfo

describe('useFdpgApplicationForm', () => {
  let changeStatus: ReturnType<typeof vi.fn>
  let messageBoxStore: ReturnType<typeof useMessageBoxStore>
  let proposalStore: ReturnType<typeof useProposalStore>

  const setUp = (proposal: Partial<IProposal>) => {
    proposalStore.currentProposal = { ...mockProposal, ...proposal } as IProposal
    return useFdpgApplicationForm(
      ref('proposalId'),
      ref(proposalStore.currentProposal.status as ProposalStatus),
      changeStatus,
      vi.fn(),
      vi.fn(),
    )
  }

  const lastMessageBox = () => vi.mocked(messageBoxStore.setMessageBoxInfo).mock.calls.at(-1)![0]

  beforeEach(() => {
    createTestingPinia()
    changeStatus = vi.fn().mockResolvedValue(undefined)
    messageBoxStore = useMessageBoxStore()
    proposalStore = useProposalStore()
  })

  describe('handleFinishProjectClick', () => {
    it.each([
      ['no data delivery', undefined],
      ['no deliveries', []],
      [
        'only closed deliveries',
        [
          delivery('Canceled', DeliveryInfoStatus.CANCELED),
          delivery('Available', DeliveryInfoStatus.RESULTS_AVAILABLE),
          delivery('Fetched', DeliveryInfoStatus.FETCHED_BY_RESEARCHER),
        ],
      ],
    ])('shows the usual text with %s and finishes on confirm', async (_label, deliveryInfos) => {
      const { handleFinishProjectClick } = setUp({
        status: ProposalStatus.ExpectDataDelivery,
        dataDelivery: deliveryInfos ? ({ deliveryInfos } as IProposal['dataDelivery']) : undefined,
      })

      handleFinishProjectClick()
      const messageBox = lastMessageBox()
      await messageBox.callback('confirm')

      expect(messageBox.title).toBe('proposal.toReadyToArchiveModalTitle')
      expect(messageBox.message).toBe('proposal.toReadyToArchiveModalDescription')
      expect(changeStatus).toHaveBeenCalledWith(ProposalStatus.FinishedProject)
    })

    it('names the deliveries that are still open', () => {
      const { handleFinishProjectClick } = setUp({
        status: ProposalStatus.ExpectDataDelivery,
        dataDelivery: {
          deliveryInfos: [
            delivery('First delivery', DeliveryInfoStatus.PENDING),
            delivery('Closed delivery', DeliveryInfoStatus.CANCELED),
            delivery('Second delivery', DeliveryInfoStatus.WAITING_FOR_DATA_SET),
          ],
        } as IProposal['dataDelivery'],
      })

      handleFinishProjectClick()

      expect(lastMessageBox().message).toBe(
        `proposal.toReadyToArchiveModalDescriptionOpenDeliveries ${JSON.stringify({ deliveries: 'First delivery, Second delivery' })}`,
      )
    })

    it('does nothing on cancel', async () => {
      const { handleFinishProjectClick } = setUp({ status: ProposalStatus.Contracting })

      handleFinishProjectClick()
      await lastMessageBox().callback('cancel')

      expect(changeStatus).not.toHaveBeenCalled()
    })
  })

  describe('handleFinishProjectDeclineClick', () => {
    it.each([
      [ProposalStatus.Contracting, 'proposal.declineProjectFinishToContracting', ProposalStatus.Contracting],
      [
        ProposalStatus.ExpectDataDelivery,
        'proposal.declineProjectFinishToExpectDataDelivery',
        ProposalStatus.ExpectDataDelivery,
      ],
      [ProposalStatus.DataResearch, 'proposal.declineProjectFinishToDataResearch', ProposalStatus.DataResearch],
      [undefined, 'proposal.declineProjectFinishToDataResearch', ProposalStatus.DataResearch],
    ])('with origin %p shows %s and returns to %s', async (statusBeforeFinish, message, target) => {
      const { handleFinishProjectDeclineClick } = setUp({ status: ProposalStatus.FinishedProject, statusBeforeFinish })

      handleFinishProjectDeclineClick()
      const messageBox = lastMessageBox()
      await messageBox.callback('confirm')

      expect(messageBox.title).toBe('proposal.declineProjectFinish')
      expect(messageBox.message).toBe(message)
      expect(changeStatus).toHaveBeenCalledTimes(1)
      expect(changeStatus).toHaveBeenCalledWith(target)
    })

    it.each([ProposalStatus.Contracting, ProposalStatus.ExpectDataDelivery])(
      'returns to %s when the proposal was loaded through transformForm, as the store does',
      async (statusBeforeFinish) => {
        const loaded = transformForm({
          ...mockProposal,
          status: ProposalStatus.FinishedProject,
          statusBeforeFinish,
        } as IProposal) as IProposal
        proposalStore.currentProposal = loaded
        const { handleFinishProjectDeclineClick } = useFdpgApplicationForm(
          ref('proposalId'),
          ref(ProposalStatus.FinishedProject),
          changeStatus,
          vi.fn(),
          vi.fn(),
        )

        handleFinishProjectDeclineClick()
        await lastMessageBox().callback('confirm')

        expect(loaded.statusBeforeFinish).toBe(statusBeforeFinish)
        expect(changeStatus).toHaveBeenCalledWith(statusBeforeFinish)
      },
    )

    it('does nothing on cancel', async () => {
      const { handleFinishProjectDeclineClick } = setUp({
        status: ProposalStatus.FinishedProject,
        statusBeforeFinish: ProposalStatus.Contracting,
      })

      handleFinishProjectDeclineClick()
      await lastMessageBox().callback('cancel')

      expect(changeStatus).not.toHaveBeenCalled()
    })
  })

  describe('screen texts', () => {
    const proposalKeys = [
      'declineProjectFinish',
      'declineProjectFinishToContracting',
      'declineProjectFinishToExpectDataDelivery',
      'declineProjectFinishToDataResearch',
      'toReadyToArchiveModalDescriptionOpenDeliveries',
    ]

    it.each([
      ['en', en],
      ['de', de],
    ])('%s has the dialog and banner texts', (_language, messages) => {
      proposalKeys.forEach((key) => expect((messages.proposal as Record<string, string>)[key]).toBeTruthy())
      expect(messages.projectStatus.LOC_PROJECT_FINISHED_BEFORE_SIGNATURE).toBeTruthy()
      expect(messages.proposal.toReadyToArchiveModalDescriptionOpenDeliveries).toContain('{deliveries}')
    })
  })
})
