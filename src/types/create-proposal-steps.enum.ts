export enum CreatPrposalSteps {
  DataSources = 1,
  Variables = 2,
  Casesohort = 3,
  DataUsage = 4,
  ProjectDetails = 5,
  ProjectParticipants = 6,
  ResearchProject = 7,
  /** Page 2 of an application to a configured data source. MII and DIfE applications never show it. */
  Guide = 8,
  /** Page 9 of an application to a configured data source. MII and DIfE applications never show it. */
  FinalCheck = 9,
}

/** Steps only an application to a configured data source has (`PHASE1-RULES.md` decision 1). */
export const CONFIGURED_ONLY_STEPS: readonly CreatPrposalSteps[] = [
  CreatPrposalSteps.Guide,
  CreatPrposalSteps.FinalCheck,
]
