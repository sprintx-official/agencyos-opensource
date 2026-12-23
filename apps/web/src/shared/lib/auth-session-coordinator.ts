const LOCK_NAME = 'agencyos-auth-session'
const EVENT_KEY = 'agencyos-auth-session-events'
const MAX_SEEN_EVENTS = 100

export type AuthSessionEvent =
  | {
      id: string
      type: 'TOKEN_REFRESHED'
      accessToken: string
      logoutGeneration: string | null
    }
  | { id: string; type: 'LOGOUT' }

export type AuthSessionWaitResult =
  | { type: 'TOKEN_REFRESHED'; accessToken: string }
  | { type: 'LOGOUT' }
  | { type: 'TIMEOUT' }

export interface AuthSessionCoordinator {
  runExclusive<T>(operation: () => Promise<T>): Promise<T>
  publishToken(accessToken: string): void
  publishLogout(): void
  subscribe(listener: (event: AuthSessionEvent) => void): () => void
  waitForTokenChange(previous: string | null, timeoutMs: number): Promise<AuthSessionWaitResult>
  getLogoutGeneration(): string | null
}

type StorageLike = {
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

type ChannelLike = {
  onmessage: ((event: MessageEvent<unknown>) => void) | null
  postMessage(message: AuthSessionEvent): void
  close(): void
}

type RunWithLock = <T>(name: string, operation: () => Promise<T>) => Promise<T>

export interface AuthSessionCoordinatorDependencies {
  createEventId: () => string
  storage: StorageLike
  subscribeStorage: (listener: (key: string, newValue: string | null) => void) => () => void
  createChannel: () => ChannelLike
  runWithLock?: RunWithLock
}

export function createAuthSessionCoordinator(
  dependencies: AuthSessionCoordinatorDependencies,
): AuthSessionCoordinator {
  const listeners = new Set<(event: AuthSessionEvent) => void>()
  const seenEventIds = new Set<string>()
  let channel: ChannelLike | null = null
  let logoutGeneration: string | null = null

  try {
    channel = dependencies.createChannel()
    channel.onmessage = (message) => {
      const event = parseEvent(message.data)
      if (event) receiveEvent(event)
    }
  } catch {
    channel = null
  }

  dependencies.subscribeStorage((key, newValue) => {
    if (key !== EVENT_KEY || !newValue) return
    const event = parseStoredEvent(newValue)
    if (event?.type === 'LOGOUT') receiveEvent(event)
  })

  function receiveEvent(event: AuthSessionEvent): void {
    if (seenEventIds.has(event.id)) return
    rememberEvent(event.id)
    if (event.type === 'LOGOUT') {
      logoutGeneration = event.id
    } else if (event.logoutGeneration !== logoutGeneration) {
      return
    }
    for (const listener of listeners) listener(event)
  }

  function rememberEvent(id: string): void {
    seenEventIds.add(id)
    if (seenEventIds.size <= MAX_SEEN_EVENTS) return
    const oldest = seenEventIds.values().next().value
    if (oldest) seenEventIds.delete(oldest)
  }

  function publishToChannel(event: AuthSessionEvent): void {
    rememberEvent(event.id)
    try {
      channel?.postMessage(event)
    } catch {
      channel = null
    }
  }

  function publishTransientLogout(event: Extract<AuthSessionEvent, { type: 'LOGOUT' }>): void {
    const payload = JSON.stringify(event)
    try {
      dependencies.storage.setItem(EVENT_KEY, payload)
    } catch {
      return
    } finally {
      try {
        dependencies.storage.removeItem(EVENT_KEY)
      } catch {
        void 0
      }
    }
  }

  function subscribe(listener: (event: AuthSessionEvent) => void): () => void {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }

  return {
    async runExclusive<T>(operation: () => Promise<T>): Promise<T> {
      if (!dependencies.runWithLock) return operation()

      let operationStarted = false
      try {
        return await dependencies.runWithLock(LOCK_NAME, () => {
          operationStarted = true
          return operation()
        })
      } catch (error) {
        if (operationStarted) throw error
        return operation()
      }
    },
    publishToken(accessToken: string): void {
      publishToChannel({
        id: dependencies.createEventId(),
        type: 'TOKEN_REFRESHED',
        accessToken,
        logoutGeneration,
      })
    },
    publishLogout(): void {
      const event = { id: dependencies.createEventId(), type: 'LOGOUT' } as const
      logoutGeneration = event.id
      publishToChannel(event)
      publishTransientLogout(event)
    },
    subscribe,
    waitForTokenChange(previous: string | null, timeoutMs: number): Promise<AuthSessionWaitResult> {
      return new Promise((resolve) => {
        let settled = false
        const unsubscribe = subscribe((event) => {
          if (event.type === 'TOKEN_REFRESHED' && event.accessToken === previous) return
          finish(
            event.type === 'TOKEN_REFRESHED'
              ? { type: 'TOKEN_REFRESHED', accessToken: event.accessToken }
              : { type: 'LOGOUT' },
          )
        })
        const timeout = setTimeout(() => finish({ type: 'TIMEOUT' }), timeoutMs)

        function finish(result: AuthSessionWaitResult): void {
          if (settled) return
          settled = true
          clearTimeout(timeout)
          unsubscribe()
          resolve(result)
        }
      })
    },
    getLogoutGeneration(): string | null {
      return logoutGeneration
    },
  }
}

function parseStoredEvent(value: string): AuthSessionEvent | null {
  try {
    return parseEvent(JSON.parse(value))
  } catch {
    return null
  }
}

function parseEvent(value: unknown): AuthSessionEvent | null {
  if (typeof value !== 'object' || value === null) return null
  const event = value as Record<string, unknown>
  if (typeof event.id !== 'string' || !event.id) return null
  if (event.type === 'LOGOUT') {
    return { id: event.id, type: 'LOGOUT' }
  }
  if (
    event.type === 'TOKEN_REFRESHED' &&
    typeof event.accessToken === 'string' &&
    (event.logoutGeneration === null || typeof event.logoutGeneration === 'string')
  ) {
    return {
      id: event.id,
      type: 'TOKEN_REFRESHED',
      accessToken: event.accessToken,
      logoutGeneration: event.logoutGeneration,
    }
  }
  return null
}

let defaultCoordinator: AuthSessionCoordinator | null = null

function getDefaultCoordinator(): AuthSessionCoordinator {
  defaultCoordinator ??= createAuthSessionCoordinator(createBrowserDependencies())
  return defaultCoordinator
}

function createBrowserDependencies(): AuthSessionCoordinatorDependencies {
  const runWithLock: RunWithLock | undefined =
    typeof navigator !== 'undefined' && navigator.locks ? requestBrowserLock : undefined

  return {
    createEventId: createId,
    storage: window.localStorage,
    subscribeStorage: (listener) => {
      const handleStorage = (event: StorageEvent) => {
        if (event.key) listener(event.key, event.newValue)
      }
      window.addEventListener('storage', handleStorage)
      return () => window.removeEventListener('storage', handleStorage)
    },
    createChannel: () => new BroadcastChannel(EVENT_KEY),
    runWithLock,
  }
}

async function requestBrowserLock<T>(name: string, operation: () => Promise<T>): Promise<T> {
  return await navigator.locks.request<Promise<T>>(name, operation)
}

function createId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`
}

export function runAuthSessionExclusive<T>(operation: () => Promise<T>): Promise<T> {
  return getDefaultCoordinator().runExclusive(operation)
}

export function publishAuthToken(accessToken: string): void {
  getDefaultCoordinator().publishToken(accessToken)
}

export function publishAuthLogout(): void {
  getDefaultCoordinator().publishLogout()
}

export function subscribeAuthSession(listener: (event: AuthSessionEvent) => void): () => void {
  return getDefaultCoordinator().subscribe(listener)
}

export function waitForAuthTokenChange(
  previous: string | null,
  timeoutMs: number,
): Promise<AuthSessionWaitResult> {
  return getDefaultCoordinator().waitForTokenChange(previous, timeoutMs)
}

export function getAuthLogoutGeneration(): string | null {
  return getDefaultCoordinator().getLogoutGeneration()
}
