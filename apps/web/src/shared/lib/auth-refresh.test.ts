import { describe, expect, it, vi } from 'vitest'
import type { AuthSessionCoordinator } from './auth-session-coordinator'
import { createAuthRefresher } from './auth-refresh'

describe('createAuthRefresher', () => {
  it('shares one same-tab refresh request between concurrent callers', async () => {
    const coordinator = createCoordinator()
    const response = deferred<string>()
    const requestRefresh = vi.fn(() => response.promise)
    let accessToken = 'expired-token'
    const refresh = createAuthRefresher({
      ...activeSession(),
      coordinator,
      getAccessToken: () => accessToken,
      setAccessToken: (token) => {
        accessToken = token
      },
      requestRefresh,
      isRevokedError: () => false,
      isTerminalError: () => false,
      invalidateSession: vi.fn(),
    })

    const first = refresh()
    const second = refresh()
    response.resolve('fresh-token')

    await expect(Promise.all([first, second])).resolves.toEqual(['fresh-token', 'fresh-token'])
    expect(requestRefresh).toHaveBeenCalledTimes(1)
    expect(accessToken).toBe('fresh-token')
    expect(coordinator.publishToken).toHaveBeenCalledWith('fresh-token')
  })

  it('reuses a token refreshed by another tab while waiting for the shared lock', async () => {
    const runExclusive = createSharedLock()
    let firstAccessToken = 'expired-token'
    let secondAccessToken = 'expired-token'
    const firstCoordinator = createCoordinator({
      runExclusive,
      publishToken: vi.fn((token) => {
        secondAccessToken = token
      }),
    })
    const secondCoordinator = createCoordinator({ runExclusive })
    const firstResponse = deferred<string>()
    const firstRequest = vi.fn(() => firstResponse.promise)
    const secondRequest = vi.fn(async () => 'unexpected-token')
    const sharedDependencies = {
      setAccessToken: (token: string) => {
        firstAccessToken = token
      },
      isRevokedError: () => false,
      isTerminalError: () => false,
      invalidateSession: vi.fn(),
    }
    const firstRefresh = createAuthRefresher({
      ...activeSession(),
      ...sharedDependencies,
      coordinator: firstCoordinator,
      getAccessToken: () => firstAccessToken,
      requestRefresh: firstRequest,
    })
    const secondRefresh = createAuthRefresher({
      ...activeSession(),
      ...sharedDependencies,
      coordinator: secondCoordinator,
      getAccessToken: () => secondAccessToken,
      setAccessToken: (token) => {
        secondAccessToken = token
      },
      requestRefresh: secondRequest,
    })

    const first = firstRefresh()
    const second = secondRefresh()
    firstResponse.resolve('first-tab-token')

    await expect(Promise.all([first, second])).resolves.toEqual([
      'first-tab-token',
      'first-tab-token',
    ])
    expect(firstRequest).toHaveBeenCalledTimes(1)
    expect(secondRequest).not.toHaveBeenCalled()
    expect(secondCoordinator.publishToken).not.toHaveBeenCalled()
  })

  it('uses a sibling token published while waiting after a revoked response', async () => {
    const revokedError = new Error('REFRESH_TOKEN_REVOKED')
    const coordinator = createCoordinator({
      waitForTokenChange: vi.fn(async () => ({
        type: 'TOKEN_REFRESHED',
        accessToken: 'sibling-token',
      })),
    })
    const requestRefresh = vi.fn(async () => {
      throw revokedError
    })
    let accessToken = 'expired-token'
    const invalidateSession = vi.fn()
    const refresh = createAuthRefresher({
      ...activeSession(),
      coordinator,
      getAccessToken: () => accessToken,
      setAccessToken: (token) => {
        accessToken = token
      },
      requestRefresh,
      isRevokedError: (error) => error === revokedError,
      isTerminalError: (error) => error === revokedError,
      invalidateSession,
    })

    await expect(refresh()).resolves.toBe('sibling-token')
    expect(coordinator.waitForTokenChange).toHaveBeenCalledWith('expired-token', 1_000)
    expect(requestRefresh).toHaveBeenCalledTimes(1)
    expect(accessToken).toBe('sibling-token')
    expect(coordinator.publishToken).not.toHaveBeenCalled()
    expect(invalidateSession).not.toHaveBeenCalled()
  })

  it('makes one bounded retry after a revoked response and no sibling token', async () => {
    const revokedError = new Error('REFRESH_TOKEN_REVOKED')
    const coordinator = createCoordinator()
    const requestRefresh = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(revokedError)
      .mockResolvedValueOnce('retry-token')
    let accessToken = 'expired-token'
    const refresh = createAuthRefresher({
      ...activeSession(),
      coordinator,
      getAccessToken: () => accessToken,
      setAccessToken: (token) => {
        accessToken = token
      },
      requestRefresh,
      isRevokedError: (error) => error === revokedError,
      isTerminalError: () => false,
      invalidateSession: vi.fn(),
    })

    await expect(refresh()).resolves.toBe('retry-token')
    expect(coordinator.waitForTokenChange).toHaveBeenCalledWith('expired-token', 1_000)
    expect(requestRefresh).toHaveBeenCalledTimes(2)
    expect(accessToken).toBe('retry-token')
    expect(coordinator.publishToken).toHaveBeenCalledOnce()
  })

  it('does not retry or invalidate after logout while waiting on a revoked response', async () => {
    const revokedError = new Error('REFRESH_TOKEN_REVOKED')
    const coordinator = createCoordinator({
      waitForTokenChange: vi.fn(async () => ({ type: 'LOGOUT' })),
    })
    const invalidateSession = vi.fn()
    const requestRefresh = vi.fn(async () => {
      throw revokedError
    })
    const refresh = createAuthRefresher({
      ...activeSession(),
      coordinator,
      getAccessToken: () => 'expired-token',
      setAccessToken: vi.fn(),
      requestRefresh,
      isRevokedError: (error) => error === revokedError,
      isTerminalError: () => false,
      invalidateSession,
    })

    await expect(refresh()).rejects.toBe(revokedError)
    expect(requestRefresh).toHaveBeenCalledOnce()
    expect(invalidateSession).not.toHaveBeenCalled()
  })

  it('discards a refresh response that arrives after logout begins', async () => {
    const response = deferred<string>()
    let logoutGeneration: string | null = null
    let sessionActive = true
    let accessToken: string | null = 'expired-token'
    const coordinator = createCoordinator({
      getLogoutGeneration: () => logoutGeneration,
    })
    const setAccessToken = vi.fn((token: string) => {
      accessToken = token
    })
    const discardRefresh = vi.fn(async () => {})
    const refresh = createAuthRefresher({
      coordinator,
      getAccessToken: () => accessToken,
      setAccessToken,
      requestRefresh: () => response.promise,
      isRevokedError: () => false,
      isTerminalError: () => false,
      invalidateSession: vi.fn(),
      isSessionActive: () => sessionActive,
      discardRefresh,
    })

    const pendingRefresh = refresh()
    logoutGeneration = 'logout-1'
    sessionActive = false
    accessToken = null
    response.resolve('late-token')

    await expect(pendingRefresh).rejects.toThrow('cancelled by logout')
    expect(discardRefresh).toHaveBeenCalledWith('late-token')
    expect(setAccessToken).not.toHaveBeenCalled()
    expect(coordinator.publishToken).not.toHaveBeenCalled()
  })

  it('invalidates the session when the revoked retry also fails', async () => {
    const revokedError = new Error('REFRESH_TOKEN_REVOKED')
    const retryError = new Error('REFRESH_TOKEN_REVOKED retry')
    const coordinator = createCoordinator()
    const requestRefresh = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(revokedError)
      .mockRejectedValueOnce(retryError)
    const invalidateSession = vi.fn()
    const refresh = createAuthRefresher({
      ...activeSession(),
      coordinator,
      getAccessToken: () => 'expired-token',
      setAccessToken: vi.fn(),
      requestRefresh,
      isRevokedError: (error) => error === revokedError || error === retryError,
      isTerminalError: () => false,
      invalidateSession,
    })

    await expect(refresh()).rejects.toBe(retryError)
    expect(requestRefresh).toHaveBeenCalledTimes(2)
    expect(invalidateSession).toHaveBeenCalledOnce()
  })

  it('invalidates the session immediately for a terminal refresh error', async () => {
    const invalidError = new Error('invalid refresh token')
    const coordinator = createCoordinator()
    const invalidateSession = vi.fn()
    const refresh = createAuthRefresher({
      ...activeSession(),
      coordinator,
      getAccessToken: () => 'expired-token',
      setAccessToken: vi.fn(),
      requestRefresh: vi.fn(async () => {
        throw invalidError
      }),
      isRevokedError: () => false,
      isTerminalError: (error) => error === invalidError,
      invalidateSession,
    })

    await expect(refresh()).rejects.toBe(invalidError)
    expect(coordinator.waitForTokenChange).not.toHaveBeenCalled()
    expect(invalidateSession).toHaveBeenCalledOnce()
  })

  it.each([
    ['network', new Error('network unavailable')],
    ['5xx', new Error('service unavailable')],
  ])('does not invalidate the session for a %s error', async (_kind, error) => {
    const coordinator = createCoordinator()
    const invalidateSession = vi.fn()
    const refresh = createAuthRefresher({
      ...activeSession(),
      coordinator,
      getAccessToken: () => 'expired-token',
      setAccessToken: vi.fn(),
      requestRefresh: vi.fn(async () => {
        throw error
      }),
      isRevokedError: () => false,
      isTerminalError: () => false,
      invalidateSession,
    })

    await expect(refresh()).rejects.toBe(error)
    expect(coordinator.waitForTokenChange).not.toHaveBeenCalled()
    expect(invalidateSession).not.toHaveBeenCalled()
  })
})

function createCoordinator(
  overrides: Partial<AuthSessionCoordinator> = {},
): AuthSessionCoordinator {
  return {
    runExclusive: async (operation) => await operation(),
    publishToken: vi.fn(),
    publishLogout: vi.fn(),
    subscribe: vi.fn(() => () => {}),
    waitForTokenChange: vi.fn(async () => ({ type: 'TIMEOUT' })),
    getLogoutGeneration: vi.fn(() => null),
    ...overrides,
  }
}

function activeSession() {
  return {
    isSessionActive: () => true,
    discardRefresh: vi.fn(async () => {}),
  }
}

function createSharedLock(): AuthSessionCoordinator['runExclusive'] {
  let tail = Promise.resolve()

  return async <T>(operation: () => Promise<T>): Promise<T> => {
    const previous = tail
    let release = () => {}
    tail = new Promise<void>((resolve) => {
      release = resolve
    })
    await previous
    try {
      return await operation()
    } finally {
      release()
    }
  }
}

function deferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void
  const promise = new Promise<T>((promiseResolve) => {
    resolve = promiseResolve
  })
  return { promise, resolve }
}
