import { NoErrorThrownError, getError } from '@/__test__/get-error'
import { proposalStatisticsMock } from '@/mocks/proposal-counts.mock'
import { useAuthStore } from '@/stores/auth/auth.store'
import { useMessageBoxStore } from '@/stores/messageBox.store'
import { useProposalStore } from '@/stores/proposal/proposal.store'
import { createTestingPinia } from '@pinia/testing'
import type { AxiosRequestConfig, AxiosResponse, AxiosResponseHeaders, InternalAxiosRequestConfig } from 'axios'
import { AxiosError } from 'axios'
import { setActivePinia } from 'pinia'
import { UploadError } from '@/types/upload-error.enum'
import { requestInterceptor, responseInterceptor } from '../api.interceptors'
import { beforeEach, describe, expect, it, vi, type MockedObject } from 'vitest'
describe('UsePanels', () => {
  let proposalStore: MockedObject<ReturnType<typeof useProposalStore>>

  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createTestingPinia())
    proposalStore = vi.mocked(useProposalStore())
    proposalStore.statistics = proposalStatisticsMock
  })

  it('should add Authoriation to header', async () => {
    const token = 'token'
    const authStore = useAuthStore()
    ;(authStore.token as any) = token
    const setFunction = vi.fn()
    const requestConfig: InternalAxiosRequestConfig = {
      headers: {
        set: setFunction,
      },
    } as any
    await requestInterceptor.onFullfilled(requestConfig)
    expect(setFunction).toHaveBeenCalledWith('Authorization', `Bearer ${token}`)
  })

  it('should return a promise error on rejected request', async () => {
    const error = new AxiosError()
    await expect(requestInterceptor.onRejected(error)).rejects.toEqual(error)
  })

  it('should return response on response fulfilled', () => {
    const response = {
      data: 's',
      status: 200,
      statusText: 'string;',
      headers: {} as AxiosResponseHeaders,
      config: {} as AxiosRequestConfig,
    } as AxiosResponse
    const result = responseInterceptor.onFullfilled(response)
    expect(result).toEqual(response)
  })

  it('should show session expired message on 401 error', async () => {
    const authStore = useAuthStore()
    const messageBoxStore = useMessageBoxStore()
    const axiosError = new AxiosError()
    axiosError.request = {
      responseURL: '',
    }
    axiosError.response = {
      data: 's',
      status: 401,
      statusText: 'string;',
      headers: {} as AxiosResponseHeaders,
      config: {} as AxiosRequestConfig,
    } as AxiosResponse

    const call = responseInterceptor.onRejected(axiosError)
    const error = await getError(async () => await call)

    expect(error).toBeDefined()
    expect(error).not.toBeInstanceOf(NoErrorThrownError)
    expect(error).toBeInstanceOf(AxiosError)
    expect(messageBoxStore.setMessageBoxInfo).toHaveBeenCalledTimes(1)
    expect(messageBoxStore.setMessageBoxInfo).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'general.expiredSession',
      }),
    )
  })

  it('should show internal error message on 500 error', async () => {
    const messageBoxStore = useMessageBoxStore()
    const axiosError = new AxiosError()
    axiosError.request = {
      responseURL: '',
    }
    axiosError.response = {
      data: 's',
      status: 500,
      statusText: 'Internal Server Error',
      headers: {} as AxiosResponseHeaders,
      config: {} as AxiosRequestConfig,
    } as AxiosResponse

    const call = responseInterceptor.onRejected(axiosError)
    const error = await getError(async () => await call)

    expect(error).toBeDefined()
    expect(error).not.toBeInstanceOf(NoErrorThrownError)
    expect(error).toBeInstanceOf(AxiosError)
    expect(messageBoxStore.setMessageBoxInfo).toHaveBeenCalledTimes(1)
    expect(messageBoxStore.setMessageBoxInfo).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'general.internalError',
      }),
    )
  })

  it.each([
    [UploadError.VirusScannerUnavailable, 503],
    [UploadError.InternalUploadError, 500],
  ])('should leave %s to the upload caller instead of the generic 500+ handler', async (code, status) => {
    const messageBoxStore = useMessageBoxStore()
    const axiosError = new AxiosError()
    axiosError.request = { responseURL: '' }
    axiosError.response = {
      data: { errors: [{ code }] },
      status,
      statusText: 'Error',
      headers: {} as AxiosResponseHeaders,
      config: {} as AxiosRequestConfig,
    } as AxiosResponse

    const error = await getError(async () => await responseInterceptor.onRejected(axiosError))

    expect(error).toBe(axiosError)
    expect(messageBoxStore.setMessageBoxInfo).not.toHaveBeenCalled()
  })

  it('still shows the generic message for a 503 that is not an upload refusal', async () => {
    const messageBoxStore = useMessageBoxStore()
    const axiosError = new AxiosError()
    axiosError.request = { responseURL: '' }
    axiosError.response = {
      data: {},
      status: 503,
      statusText: 'Service Unavailable',
      headers: {} as AxiosResponseHeaders,
      config: {} as AxiosRequestConfig,
    } as AxiosResponse

    await getError(async () => await responseInterceptor.onRejected(axiosError))

    expect(messageBoxStore.setMessageBoxInfo).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'general.internalError' }),
    )
  })

  it('should show auth error message on 403 error without proposalId', async () => {
    const authStore = useAuthStore()
    ;(authStore.isLoggedIn as any) = true
    const messageBoxStore = useMessageBoxStore()
    const axiosError = new AxiosError()
    axiosError.request = {
      responseURL: 'https://example.com/api/some-endpoint',
    }
    axiosError.response = {
      data: 's',
      status: 403,
      statusText: 'Forbidden',
      headers: {} as AxiosResponseHeaders,
      config: {} as AxiosRequestConfig,
    } as AxiosResponse

    const call = responseInterceptor.onRejected(axiosError)
    const error = await getError(async () => await call)

    expect(error).toBeDefined()
    expect(error).not.toBeInstanceOf(NoErrorThrownError)
    expect(error).toBeInstanceOf(AxiosError)
    expect(messageBoxStore.setMessageBoxInfo).toHaveBeenCalledTimes(1)
    expect(messageBoxStore.setMessageBoxInfo).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'general.authError',
      }),
    )
  })
})
