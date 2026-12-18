import type { ILocalizedText } from '@/types/data-source-config.types'
import { localizedText } from '@/utils/localized-text.util'

/** A data holder as page 1 lists it: its id and its name. */
export interface INamedDataHolder {
  _id: string
  name: ILocalizedText
}

type Translate = (key: string, params?: Record<string, unknown>) => string

/** Researchers see three or more data holders as "Several data holders (n)" in lists (FDPG-26). */
export const SEVERAL_DATA_HOLDERS_FROM = 3

/** One or two data holders by name; three or more as "Several data holders (n)". */
export const dataHolderSummary = (holders: readonly INamedDataHolder[], locale: string, t: Translate): string =>
  holders.length >= SEVERAL_DATA_HOLDERS_FROM
    ? t('proposal.severalDataHolders', { n: holders.length })
    : holders.map((holder) => localizedText(holder.name, locale)).join(', ')

/** A data source offers the data-holder choice only when it has more than one data holder (FDPG-26). */
export const offersDataHolderChoice = (holders: readonly INamedDataHolder[] | undefined): boolean =>
  (holders?.length ?? 0) > 1

/**
 * The data-holder line of a configured part on the review page, as the API sends it to the PDF (FDPG-26). No
 * chosen data holders means "All data holders", the default; that line shows only where the data source has more
 * than one data holder. A chosen data holder whose name is not known shows by its id.
 */
export const dataHolderChoiceOf = (
  chosenIds: readonly string[] | undefined,
  holders: readonly INamedDataHolder[],
): { all: boolean; names: ILocalizedText[] } | undefined => {
  if (chosenIds?.length) {
    const names = new Map(holders.map((holder) => [holder._id, holder.name]))
    return { all: false, names: chosenIds.map((id) => names.get(id) ?? { de: id, en: id }) }
  }
  return offersDataHolderChoice(holders) ? { all: true, names: [] } : undefined
}

/** "All data holders", or the chosen data holders' names. */
export const dataHolderChoiceText = (
  choice: { all: boolean; names: ILocalizedText[] },
  locale: string,
  t: Translate,
): string =>
  choice.all
    ? t('proposal.dataSourceSearch_allDataHolders')
    : choice.names.map((name) => localizedText(name, locale)).join('; ')
