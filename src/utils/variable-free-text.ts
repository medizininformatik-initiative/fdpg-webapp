import { VariableMethod } from '@/types/data-source-config.types'
import type { IVariablesSettings } from '@/types/form-definition.types'
import { localizedText } from '@/utils/localized-text.util'

/**
 * Whether page 3's free text needs an answer: with Method C always, with Method A and B when the form version
 * says so. The server checks the same at hand-in (`variables-settings.service.ts`, `checkText`).
 */
export const isFreeTextRequired = (method?: VariableMethod, settings?: IVariablesSettings): boolean =>
  method === VariableMethod.C || Boolean(settings?.freeTextRequired)

/** The field's label: fixed with Method C, else the data source's own label or the standard one. */
export const freeTextLabel = (
  method: VariableMethod | undefined,
  settings: IVariablesSettings | undefined,
  locale: string,
  t: (key: string) => string,
): string =>
  method === VariableMethod.C
    ? t('proposal.variables_freeTextLabelC')
    : localizedText(settings?.freeTextLabel, locale) || t('proposal.variables_freeTextLabel')

/** The id of the text box, which the label, "Next Step" and page 9's link use. */
export const freeTextInputId = (suffix = 'page3'): string => `variable-free-text-${suffix}`
