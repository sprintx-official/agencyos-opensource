import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'
import { isRevokedRefreshError, isTerminalRefreshError } from './auth-refresh-error'

describe('auth refresh error classification', () => {
  it.each([401, 403])('classifies HTTP %s as terminal', (status) => {
    expect(isTerminalRefreshError(createResponseError(status))).toBe(true)
  })

  it.each([500, 502, 503])('keeps HTTP %s recoverable', (status) => {
    expect(isTerminalRefreshError(createResponseError(status))).toBe(false)
  })

  it('keeps a network error recoverable', () => {
    expect(isTerminalRefreshError(new AxiosError('network unavailable'))).toBe(false)
  })

  it('recognizes the dedicated consumed-token response', () => {
    const error = createResponseError(401, 'REFRESH_TOKEN_REVOKED')

    expect(isRevokedRefreshError(error)).toBe(true)
  })
})

function createResponseError(status: number, code?: string): AxiosError {
  const error = new AxiosError('request failed')
  error.response = {
    config: { headers: new AxiosHeaders() },
    data: code ? { error: { code } } : {},
    headers: {},
    status,
    statusText: 'Request failed',
  }
  return error
}
