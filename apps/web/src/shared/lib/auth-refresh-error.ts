import { isAxiosError } from 'axios'

export function isRevokedRefreshError(error: unknown): boolean {
  return (
    isAxiosError<{ error?: { code?: string } }>(error) &&
    error.response?.data?.error?.code === 'REFRESH_TOKEN_REVOKED'
  )
}

export function isTerminalRefreshError(error: unknown): boolean {
  if (!isAxiosError(error)) return false
  const status = error.response?.status
  return status === 401 || status === 403
}
