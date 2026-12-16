import { loadReleasedForm } from '@/components/configured-form/released-forms'
import type { ConfiguredSummaryPart } from '@/types/configured-print-part.types'
import { VariableSelectionService } from '@/services/config-template/variable-selection.service'
import { useOfferedDataSourcesStore } from '@/stores/offered-data-sources/offered-data-sources.store'
import { VariableMethod } from '@/types/data-source-config.types'
import type { IConfiguredDataSourcePart } from '@/types/proposal.types'
import { dataHolderChoiceOf } from '@/utils/data-holder-choice.util'

/**
 * The review page's configured parts (review finding B4), in the shape the API sends the PDF's print page
 * (`printConfiguredParts`): the released form version the application holds, the data source's names and method,
 * and for Method A the marked file's name. A request that fails leaves its fields out: the summary then says the
 * part could not be shown, and the rest of the page still shows.
 */
export const loadConfiguredSummaryParts = async (
  proposalId: string,
  parts: IConfiguredDataSourcePart[] = [],
): Promise<ConfiguredSummaryPart[]> => {
  const offeredStore = useOfferedDataSourcesStore()
  return Promise.all(
    parts.map(async (part) => {
      const [form] = await Promise.all([
        loadReleasedForm(part.key, part.formVersion).catch(() => undefined),
        offeredStore.loadOne(part.key),
      ])
      const dataSource = offeredStore.configuredByKey[part.key]
      const variableFileName =
        dataSource?.variableMethod === VariableMethod.A
          ? await new VariableSelectionService()
              .get(proposalId, part.key)
              .then((selection) => selection.file?.fileName)
              .catch(() => undefined)
          : undefined
      return {
        key: part.key,
        formVersion: part.formVersion,
        shortName: dataSource?.shortName,
        name: dataSource?.name,
        variableMethod: dataSource?.variableMethod,
        form: form ? { basicFields: form.basicFields, elements: form.elements, variables: form.variables } : undefined,
        variableFileName,
        dataHolderChoice: dataHolderChoiceOf(part.dataHolderIds, dataSource?.dataHolders ?? []),
        answers: part.answers,
        variableText: part.variableText,
      }
    }),
  )
}
