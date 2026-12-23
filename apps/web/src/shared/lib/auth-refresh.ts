import type { AuthSessionCoordinator } from './auth-session-coordinator'

export interface AuthRefresherDependencies {
  coordinator: AuthSessionCoordinator
  getAccessToken: () => string | null
  setAccessToken: (token: string) => void
  requestRefresh: () => Promise<string>
  isRevokedError: (error: unknown) => boolean
  isTerminalError: (error: unknown) => boolean
  invalidateSession: () => void
  isSessionActive: () => boolean
  discardRefresh: (accessToken: string) => Promise<void>
}

class AuthRefreshCancelledError extends Error {
  constructor() {
    super('Auth refresh cancelled by logout')
    this.name = 'AuthRefreshCancelledError'
  }
}

export function createAuthRefresher(
  dependencies: AuthRefresherDependencies,
): () => Promise<string> {
  let inFlight: Promise<string> | null = null
  let lastAppliedRefreshToken: string | null = null

  dependencies.coordinator.subscribe((event) => {
    if (event.type !== 'LOGOUT' || !lastAppliedRefreshToken) return
    const accessToken = lastAppliedRefreshToken
    lastAppliedRefreshToken = null
    void dependencies.discardRefresh(accessToken).catch(() => undefined)
  })

  return () => {
    if (inFlight) return inFlight

    const observedToken = dependencies.getAccessToken()
    const logoutGeneration = dependencies.coordinator.getLogoutGeneration()
    const operation = refreshWithRetry(observedToken, logoutGeneration)
    inFlight = operation
    operation.then(clearInFlight, clearInFlight)
    return operation

    function clearInFlight(): void {
      if (inFlight === operation) inFlight = null
    }
  }

  async function refreshWithRetry(
    observedToken: string | null,
    logoutGeneration: string | null,
  ): Promise<string> {
    try {
      return await refreshUnderLock(observedToken, logoutGeneration, false)
    } catch (error) {
      if (isCancelled(logoutGeneration)) throw error
      if (!dependencies.isRevokedError(error)) throw error

      const change = await dependencies.coordinator.waitForTokenChange(observedToken, 1_000)
      if (change.type === 'LOGOUT' || isCancelled(logoutGeneration)) throw error
      if (change.type === 'TOKEN_REFRESHED' && change.accessToken !== observedToken) {
        dependencies.setAccessToken(change.accessToken)
        return change.accessToken
      }

      return await refreshUnderLock(observedToken, logoutGeneration, true)
    }
  }

  async function refreshUnderLock(
    observedToken: string | null,
    logoutGeneration: string | null,
    isRetry: boolean,
  ): Promise<string> {
    return await dependencies.coordinator.runExclusive(async () => {
      if (isCancelled(logoutGeneration)) throw new AuthRefreshCancelledError()
      const currentToken = dependencies.getAccessToken()
      if (currentToken !== null && currentToken !== observedToken) return currentToken

      try {
        const token = await dependencies.requestRefresh()
        if (isCancelled(logoutGeneration)) {
          await dependencies.discardRefresh(token)
          throw new AuthRefreshCancelledError()
        }
        lastAppliedRefreshToken = token
        dependencies.setAccessToken(token)
        dependencies.coordinator.publishToken(token)
        return token
      } catch (error) {
        if (error instanceof AuthRefreshCancelledError || isCancelled(logoutGeneration)) {
          throw error
        }
        const isRevoked = dependencies.isRevokedError(error)
        if ((dependencies.isTerminalError(error) && !isRevoked) || (isRetry && isRevoked)) {
          dependencies.invalidateSession()
        }
        throw error
      }
    })
  }

  function isCancelled(logoutGeneration: string | null): boolean {
    return (
      dependencies.coordinator.getLogoutGeneration() !== logoutGeneration ||
      !dependencies.isSessionActive()
    )
  }
}
