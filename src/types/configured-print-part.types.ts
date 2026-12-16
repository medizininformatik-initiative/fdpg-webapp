import type { ILocalizedText, VariableMethod } from '@/types/data-source-config.types'
import type { IBasicFieldSetting, IFormElement, IVariablesSettings } from '@/types/form-definition.types'
import type { IConfiguredDataSourcePart } from '@/types/proposal.types'

/**
 * One configured data source's part as the review page and the PDF show it (review finding B4). The API sends
 * it with the application to the print page as `printConfiguredParts`
 * (`fdpg-api/src/modules/proposal/types/configured-print-part.interface.ts`); the review page builds it from
 * the released form version and the data source's record. The answers stay in `configuredDataSources`.
 */
export interface IConfiguredPrintPart {
  key: string
  formVersion: number
  shortName?: string
  name?: ILocalizedText
  variableMethod?: VariableMethod
  /** The released form version the application holds; absent when it could not be read. */
  form?: {
    basicFields: IBasicFieldSetting[]
    elements: IFormElement[]
    variables?: IVariablesSettings
  }
  /** Method A: the name of the marked file, when one is uploaded. */
  variableFileName?: string
  /**
   * FDPG-26: "All data holders" (`all`), or the names of the chosen data holders. Absent for a data source with one
   * data holder.
   */
  dataHolderChoice?: { all: boolean; names: ILocalizedText[] }
}

/** A part as the read-only summary shows it: the print data with the researcher's answers and free text. */
export type ConfiguredSummaryPart = IConfiguredPrintPart & Pick<IConfiguredDataSourcePart, 'answers' | 'variableText'>
