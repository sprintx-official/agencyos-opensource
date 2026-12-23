import axios, { isAxiosError } from 'axios'
import type { AxiosError } from 'axios'
import { useAuthStore } from './auth'
import { createAuthRefresher } from './auth-refresh'
import { isRevokedRefreshError, isTerminalRefreshError } from './auth-refresh-error'
import {
  getAuthLogoutGeneration,
  publishAuthLogout,
  publishAuthToken,
  runAuthSessionExclusive,
  subscribeAuthSession,
  waitForAuthTokenChange,
} from './auth-session-coordinator'

export function extractErrorMessage(err: unknown, fallback: string): string {
  if (isAxiosError(err)) {
    const data = (
      err as AxiosError<{
        error?: { message?: string; details?: { field?: string; message?: string }[] }
      }>
    ).response?.data
    const details = data?.error?.details
    if (Array.isArray(details) && details.length > 0) {
      const messages = details.map((d) => d?.message).filter(Boolean)
      if (messages.length > 0) return messages.join(', ')
    }
    if (data?.error?.message) return data.error.message
  }
  if (err && typeof err === 'object' && 'message' in err) {
    const message = (err as { message: unknown }).message
    if (typeof message === 'string' && message.length > 0) return message
  }
  return fallback
}

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api/v1'
export const SOCKET_URL = API_BASE_URL.replace('/api/v1', '')

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
})

const requestRefresh = async (): Promise<string> => {
  const { data } = await axios.post<{ accessToken: string }>(
    `${api.defaults.baseURL}/auth/refresh`,
    {},
    { withCredentials: true },
  )
  return data.accessToken
}

export const refreshAccessToken = createAuthRefresher({
  coordinator: {
    runExclusive: runAuthSessionExclusive,
    publishToken: publishAuthToken,
    publishLogout: publishAuthLogout,
    subscribe: subscribeAuthSession,
    waitForTokenChange: waitForAuthTokenChange,
    getLogoutGeneration: getAuthLogoutGeneration,
  },
  getAccessToken: () => useAuthStore.getState().accessToken,
  setAccessToken: (accessToken) => useAuthStore.getState().setAccessToken(accessToken),
  requestRefresh,
  isRevokedError: isRevokedRefreshError,
  isTerminalError: isTerminalRefreshError,
  invalidateSession: () => {
    useAuthStore.getState().logout()
    window.location.href = '/login'
  },
  isSessionActive: () => useAuthStore.getState().user !== null,
  discardRefresh: async (accessToken) => {
    await requestLogout(accessToken)
  },
})

export async function logoutSession(): Promise<void> {
  const accessToken = useAuthStore.getState().accessToken
  useAuthStore.getState().logout()

  await runAuthSessionExclusive(async () => {
    try {
      await requestLogout(accessToken)
    } catch (error) {
      if (!isAxiosError(error) || error.response?.status !== 401) throw error

      const freshToken = await requestRefresh()
      await requestLogout(freshToken)
    }
  })
}

function requestLogout(accessToken: string | null): Promise<unknown> {
  return axios.post(
    `${api.defaults.baseURL}/auth/logout`,
    {},
    {
      withCredentials: true,
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
    },
  )
}

api.interceptors.request.use(async (config) => {
  let token = useAuthStore.getState().accessToken
  if (!token && useAuthStore.getState().user) {
    token = await refreshAccessToken()
  }
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true
      const newToken = await refreshAccessToken()
      originalRequest.headers.Authorization = `Bearer ${newToken}`
      return api(originalRequest)
    }
    return Promise.reject(error)
  },
)

export { api }
