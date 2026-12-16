export enum RouteName {
  NoPermission = 'NoPermission',
  Dashboard = 'Dashboard',
  Pending = 'Pending',
  Archived = 'Archived',
  Published = 'Published',
  CreateProposal = 'CreateProposal',
  EditProposal = 'EditProposal',
  ProposalDetails = 'ProposalDetails',
  ReviewProposal = 'ReviewProposal',
  Ongoing = 'Ongoing',
  Completed = 'Completed',
  UserProfile = 'UserProfile',
  EditRegisteredProject = 'EditRegisteredProject',
  RegisterNewProject = 'RegisterNewProject',
  Locations = 'Locations',
  Overview = 'Overview',
  DataSourceAdminHome = 'DataSourceAdminHome',
  // Phase 1 (delivery A): Admin
  AdminRecords = 'AdminRecords',
  AdminDataHolders = 'AdminDataHolders',
  AdminRegistry = 'AdminRegistry',
  AdminRegistryNew = 'AdminRegistryNew',
  AdminRegistryDetail = 'AdminRegistryDetail',
  AdminRegistryHolders = 'AdminRegistryHolders',
  AdminReleases = 'AdminReleases',
  AdminReleaseDetail = 'AdminReleaseDetail',
  AdminGuide = 'AdminGuide',
  // Phase 1 (delivery A): DataSourceAdmin
  DataSourceAdminForm = 'DataSourceAdminForm',
  DataSourceAdminVariables = 'DataSourceAdminVariables',
  DataSourceAdminPreview = 'DataSourceAdminPreview',
  DataSourceAdminHolders = 'DataSourceAdminHolders',
}

export type FdpgDashboardRoutes =
  | RouteName.Overview
  | RouteName.Pending
  | RouteName.Ongoing
  | RouteName.Completed
  | RouteName.Dashboard
