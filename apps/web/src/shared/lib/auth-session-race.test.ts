import { describe, expect, it, vi } from 'vitest'
import {
  createAuthSessionCoordinator,
  type AuthSessionCoordinator,
  type AuthSessionEvent,
} from './auth-session-coordinator'
import { createAuthRefresher } from './auth-refresh'

describe('no-lock auth session coordination', () => {
  it.each(['refresh HTTP response first', 'logout HTTP response first'] as const)(
    'keeps logout final when the %s',
    async (responseOrder) => {
      const channels = createChannelHub()
      const refreshTab = createTabCoordinator('refresh-tab', channels)
      const logoutTab = createTabCoordinator('logout-tab', channels)
      const refreshState = createTabState(refreshTab)
      const logoutState = createTabState(logoutTab)
      const refreshResponse = deferred<string>()
      const requestStarted = deferred<void>()
      let refreshCookie: string | null = 'original-cookie'
      const completeLogoutResponse = vi.fn(() => {
        refreshCookie = null
      })

      const discardRefresh = vi.fn(async () => {
        refreshCookie = null
      })
      const requestRefresh = vi.fn(async () => {
        requestStarted.resolve()
        const accessToken = await refreshResponse.promise
        refreshCookie = 'rotated-cookie'
        return accessToken
      })
      const refresh = createAuthRefresher({
        coordinator: refreshTab,
        getAccessToken: () => refreshState.accessToken,
        setAccessToken: (accessToken) => {
          refreshState.accessToken = accessToken
        },
        requestRefresh,
        isRevokedError: () => false,
        isTerminalError: () => false,
        invalidateSession: vi.fn(),
        isSessionActive: () => refreshState.active,
        discardRefresh,
      })

      const pendingRefresh = refresh()
      await requestStarted.promise
      logoutState.active = false
      logoutState.accessToken = null
      logoutTab.publishLogout()

      if (responseOrder === 'logout HTTP response first') {
        completeLogoutResponse()
      }
      refreshResponse.resolve('late-access-token')
      await expect(pendingRefresh).rejects.toThrow('cancelled by logout')
      if (responseOrder === 'refresh HTTP response first') {
        completeLogoutResponse()
      }

      expect(requestRefresh).toHaveBeenCalledOnce()
      expect(completeLogoutResponse).toHaveBeenCalledOnce()
      expect(discardRefresh).toHaveBeenCalledWith('late-access-token')
      expect(refreshCookie).toBeNull()
      expect(refreshState).toMatchObject({ active: false, accessToken: null })
      expect(logoutState).toMatchObject({ active: false, accessToken: null })
      expect(logoutState.events).not.toContain('TOKEN_REFRESHED')
    },
  )

  it('cleans a rotated cookie when logout delivery trails both HTTP responses', async () => {
    const channels = createChannelHub()
    const refreshTab = createTabCoordinator('refresh-tab', channels)
    const logoutTab = createTabCoordinator('logout-tab', channels)
    const refreshState = createTabState(refreshTab)
    const logoutState = createTabState(logoutTab)
    const refreshResponse = deferred<string>()
    const session = { refreshCookie: 'original-cookie' as string | null }
    const discardRefresh = vi.fn(async () => {
      session.refreshCookie = null
    })
    const refresh = createAuthRefresher({
      coordinator: refreshTab,
      getAccessToken: () => refreshState.accessToken,
      setAccessToken: (accessToken) => {
        refreshState.accessToken = accessToken
      },
      requestRefresh: async () => {
        const accessToken = await refreshResponse.promise
        session.refreshCookie = 'rotated-cookie'
        return accessToken
      },
      isRevokedError: () => false,
      isTerminalError: () => false,
      invalidateSession: vi.fn(),
      isSessionActive: () => refreshState.active,
      discardRefresh,
    })

    channels.hold()
    const pendingRefresh = refresh()
    logoutState.active = false
    logoutState.accessToken = null
    logoutTab.publishLogout()
    session.refreshCookie = null
    refreshResponse.resolve('late-access-token')

    await expect(pendingRefresh).resolves.toBe('late-access-token')
    expect(session.refreshCookie).toBe('rotated-cookie')
    channels.flush()
    await Promise.resolve()

    expect(discardRefresh).toHaveBeenCalledWith('late-access-token')
    expect(session.refreshCookie).toBeNull()
    expect(refreshState).toMatchObject({ active: false, accessToken: null })
    expect(logoutState).toMatchObject({ active: false, accessToken: null })
  })
})

function createTabCoordinator(
  tabId: string,
  channels: ReturnType<typeof createChannelHub>,
): AuthSessionCoordinator {
  let eventNumber = 0
  return createAuthSessionCoordinator({
    createEventId: () => `${tabId}-${++eventNumber}`,
    storage: {
      setItem: () => {},
      removeItem: () => {},
    },
    subscribeStorage: () => () => {},
    createChannel: () => channels.open(tabId),
  })
}

function createTabState(coordinator: AuthSessionCoordinator) {
  const state = {
    active: true,
    accessToken: 'expired-token' as string | null,
    events: [] as AuthSessionEvent['type'][],
  }
  coordinator.subscribe((event) => {
    state.events.push(event.type)
    if (event.type === 'TOKEN_REFRESHED') {
      state.accessToken = event.accessToken
    } else {
      state.active = false
      state.accessToken = null
    }
  })
  return state
}

function createChannelHub() {
  const channels = new Set<{
    tabId: string
    onmessage: ((event: MessageEvent<unknown>) => void) | null
  }>()
  const heldMessages: Array<() => void> = []
  let holding = false

  function deliver(message: AuthSessionEvent, sender: string): void {
    for (const peer of channels) {
      if (peer.tabId !== sender) {
        peer.onmessage?.({ data: message } as MessageEvent<unknown>)
      }
    }
  }

  return {
    hold() {
      holding = true
    },
    flush() {
      holding = false
      for (const deliverHeld of heldMessages.splice(0)) deliverHeld()
    },
    open(tabId: string) {
      const channel = {
        tabId,
        onmessage: null as ((event: MessageEvent<unknown>) => void) | null,
        postMessage(message: AuthSessionEvent) {
          if (holding) heldMessages.push(() => deliver(message, tabId))
          else deliver(message, tabId)
        },
        close() {
          channels.delete(channel)
        },
      }
      channels.add(channel)
      return channel
    },
  }
}

function deferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void
  const promise = new Promise<T>((promiseResolve) => {
    resolve = promiseResolve
  })
  return { promise, resolve }
}
