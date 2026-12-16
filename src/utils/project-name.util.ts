interface INamedProject {
  _id?: string
  projectAbbreviation?: string | null
  /** The list endpoints carry the title here. */
  projectTitle?: string | null
  /** A full application carries it here. */
  userProject?: { generalProjectInformation?: { projectTitle?: string | null } | null } | null
}

const filled = (value: string | null | undefined): string | undefined => value?.trim() || undefined

/**
 * The name that stands for a project on cards, in lists, breadcrumbs and dialogs: its abbreviation; for an application
 * to a configured data source that left the abbreviation empty (FDPG-7), its project title, and before the title is
 * typed in, its id. MII applications always have an abbreviation, so they read as today. The API's e-mails use the
 * same order (`fdpg-api/src/modules/proposal/utils/project-name.util.ts`).
 */
export const projectDisplayName = (project: INamedProject | null | undefined): string =>
  filled(project?.projectAbbreviation) ??
  filled(project?.projectTitle) ??
  filled(project?.userProject?.generalProjectInformation?.projectTitle) ??
  project?._id ??
  ''

/**
 * The start of a file name for a project's downloads: its abbreviation, or its id when the abbreviation is empty
 * (FDPG-7). The title is not used: it is long and may hold characters a file name cannot.
 */
export const projectFileName = (project: Pick<INamedProject, '_id' | 'projectAbbreviation'> | null | undefined) =>
  filled(project?.projectAbbreviation) ?? project?._id ?? ''
