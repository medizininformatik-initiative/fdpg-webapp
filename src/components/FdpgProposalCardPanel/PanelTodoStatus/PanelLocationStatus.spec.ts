import { mockProposalDetail } from '@/mocks/proposal.mock'
import { LocationState, ProposalStatus } from '@/types/proposal.types'
import { shallowMount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import PanelLocationStatus from './PanelLocationStatus.vue'
import PanelTodoStatus from './PanelTodoStatus.vue'

const mountWith = (status: ProposalStatus, locationState: LocationState) =>
  shallowMount(PanelLocationStatus, {
    props: { proposal: { ...mockProposalDetail, status, locationState } },
  }).findComponent(PanelTodoStatus)

describe('PanelLocationStatus.vue', () => {
  it('shows the location state in an open project', () => {
    const panel = mountWith(ProposalStatus.Contracting, LocationState.ResearcherAcceptedContract)

    expect(panel.props()).toEqual({
      message: `locationStatus.${LocationState.ResearcherAcceptedContract}`,
      iconClass: 'fa-solid fa-file-signature',
      styleClass: 'active',
    })
  })

  it.each([LocationState.UacApproved, LocationState.ResearcherAcceptedContract])(
    'shows "finished before signing" when the project was finished and the location is %s',
    (locationState) => {
      const panel = mountWith(ProposalStatus.FinishedProject, locationState)

      expect(panel.props()).toEqual({
        message: 'projectStatus.LOC_PROJECT_FINISHED_BEFORE_SIGNATURE',
        iconClass: 'fa-solid fa-ban',
        styleClass: 'pending',
      })
    },
  )

  it('keeps the location state of a site that signed in a finished project', () => {
    const panel = mountWith(ProposalStatus.FinishedProject, LocationState.SignedContractAndContractingDone)

    expect(panel.props('message')).toBe(`locationStatus.${LocationState.SignedContractAndContractingDone}`)
  })
})
