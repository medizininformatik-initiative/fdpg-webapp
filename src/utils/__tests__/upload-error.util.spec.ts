import { BadRequestError } from '@/types/bad-request-error.enum'
import { AxiosError } from 'axios'
import {
  getUploadErrorCode,
  getUploadErrorMessageKey,
  resolveUploadErrorMessageKey,
  UPLOAD_ERROR_FALLBACK_MESSAGE_KEY,
} from '../upload-error.util'

const apiError = (...codes: string[]): AxiosError => {
  const error = new AxiosError()
  error.response = { data: { errors: codes.map((code) => ({ code })) } } as never
  return error
}

describe('getUploadErrorCode', () => {
  it('reads a known code out of the envelope', () => {
    expect(getUploadErrorCode(apiError(BadRequestError.UploadContentTypeMismatch))).toBe(
      BadRequestError.UploadContentTypeMismatch,
    )
  })

  it('picks the first code it knows, ignoring the rest', () => {
    const error = apiError(BadRequestError.ProposalStatusNotSwitchable, BadRequestError.UploadContentTypeMismatch)

    expect(getUploadErrorCode(error)).toBe(BadRequestError.UploadContentTypeMismatch)
  })

  it('returns nothing for a code that is not an upload refusal', () => {
    expect(getUploadErrorCode(apiError(BadRequestError.DeclineReason))).toBeUndefined()
  })

  it('returns nothing when the response carries no errors array', () => {
    const error = new AxiosError()
    error.response = { data: {} } as never

    expect(getUploadErrorCode(error)).toBeUndefined()
  })

  it('returns nothing for an error that did not come from the API', () => {
    expect(getUploadErrorCode(new Error('network'))).toBeUndefined()
    expect(getUploadErrorCode(undefined)).toBeUndefined()
  })
})

describe('getUploadErrorMessageKey', () => {
  it.each([
    [BadRequestError.UploadMimetypeNotSupported, 'general.invalidMimetype'],
    [BadRequestError.UploadContentTypeMismatch, 'general.uploadContentTypeMismatch'],
  ])('maps %s to its key', (code, key) => {
    expect(getUploadErrorMessageKey(code)).toBe(key)
  })

  it('maps nothing when there is no code', () => {
    expect(getUploadErrorMessageKey(undefined)).toBeUndefined()
  })
})

describe('resolveUploadErrorMessageKey', () => {
  const published = (...keys: string[]) => {
    const set = new Set(keys)
    return (key: string) => set.has(key)
  }

  it('uses the key once its text is published', () => {
    const key = resolveUploadErrorMessageKey(
      BadRequestError.UploadContentTypeMismatch,
      published('general.uploadContentTypeMismatch'),
    )

    expect(key).toBe('general.uploadContentTypeMismatch')
  })

  it('falls back while the text is not published, so no key reaches the user', () => {
    const key = resolveUploadErrorMessageKey(BadRequestError.UploadContentTypeMismatch, published())

    expect(key).toBe(UPLOAD_ERROR_FALLBACK_MESSAGE_KEY)
  })

  it('stays silent for a code it does not handle', () => {
    expect(resolveUploadErrorMessageKey(undefined, published())).toBeUndefined()
  })
})
