import { BadRequestError } from '@/types/bad-request-error.enum'
import { UploadError } from '@/types/upload-error.enum'
import axios from 'axios'

/**
 * Turns the API's error envelope into a message key.
 *
 * The API refuses an upload with a coded error; the code, not the HTTP status, says what to tell
 * the user. Keys not yet present in the locale files fall back to the generic message, so a
 * refusal is always readable even before the texts come back from the translation sheet.
 */

export const UPLOAD_ERROR_MESSAGE_KEYS: Record<string, string> = {
  [BadRequestError.UploadMimetypeNotSupported]: 'general.invalidMimetype',
  [BadRequestError.UploadContentTypeMismatch]: 'general.uploadContentTypeMismatch',
  [UploadError.VirusDetected]: 'general.uploadVirusDetected',
  [UploadError.VirusScannerUnavailable]: 'general.uploadScannerUnavailable',
  [UploadError.FileTooLarge]: 'general.uploadFileTooLarge',
  [UploadError.InternalUploadError]: 'general.uploadInternalError',
  [BadRequestError.VariableFileHasMacros]: 'proposal.variables_refusedMacros',
  [BadRequestError.VariableFileColumnsDoNotMatch]: 'proposal.variables_refusedColumns',
  [BadRequestError.VariableFileNothingMarked]: 'proposal.variables_refusedNothing',
  [BadRequestError.UploadLegacyWorkbook]: 'general.uploadLegacyWorkbook',
}

/**
 * The refusals page 3's Method A upload has a wording of its own for. Each names the problem and what to do,
 * so a reader never has to guess which of the checks turned their file away.
 */
export const VARIABLE_FILE_REFUSAL_TITLE_KEYS: Record<string, string> = {
  [BadRequestError.VariableFileHasMacros]: 'proposal.variables_refusedMacrosTitle',
  [BadRequestError.VariableFileColumnsDoNotMatch]: 'proposal.variables_refusedColumnsTitle',
  [BadRequestError.VariableFileNothingMarked]: 'proposal.variables_refusedNothingTitle',
  [BadRequestError.UploadLegacyWorkbook]: 'proposal.variables_refusedLegacyTitle',
}

export const getVariableFileRefusalTitleKey = (code: string | undefined): string | undefined =>
  code ? VARIABLE_FILE_REFUSAL_TITLE_KEYS[code] : undefined

export const UPLOAD_ERROR_FALLBACK_MESSAGE_KEY = 'general.genericError'

/** Reads the first known code out of the API's errors[] envelope. */
export const getUploadErrorCode = (error: unknown): string | undefined => {
  if (!axios.isAxiosError(error)) {
    return undefined
  }

  const errors = error.response?.data?.errors
  if (!Array.isArray(errors)) {
    return undefined
  }

  return errors
    .map((apiError: { code?: string }) => apiError?.code)
    .find((code) => code && code in UPLOAD_ERROR_MESSAGE_KEYS)
}

export const getUploadErrorMessageKey = (code: string | undefined): string | undefined =>
  code ? UPLOAD_ERROR_MESSAGE_KEYS[code] : undefined

/**
 * Picks the key to render.
 *
 * @param hasTranslation `te` from `useI18n`. A key whose text has not been published yet would
 * otherwise be shown to the user verbatim.
 */
export const resolveUploadErrorMessageKey = (
  code: string | undefined,
  hasTranslation: (key: string) => boolean,
): string | undefined => {
  const key = getUploadErrorMessageKey(code)
  if (key === undefined) {
    return undefined
  }
  return hasTranslation(key) ? key : UPLOAD_ERROR_FALLBACK_MESSAGE_KEY
}

/**
 * A detected virus will never be accepted, so the file is dropped from any pending list rather
 * than leaving the user to retry it. A scanner outage is temporary, so the file is kept.
 */
export const shouldDiscardFile = (code: string | undefined): boolean => code === UploadError.VirusDetected
