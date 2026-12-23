import { describe, expect, it, vi } from 'vitest'
import {
  createAuthSessionCoordinator,
  type AuthSessionCoordinator,
  type AuthSessionEvent,
} from './auth-session-coordinator'

const EVENT_KEY = 'agencyos-auth-session-events'

describe('createAuthSessionCoordinator', () => {
  it('serializes operations from two tabs with Web Locks', async () => {
    const browser = createFakeBrowser()
    const runWithLock = createSharedLock()
    const first = browser.createCoordinator('first', { runWithLock })
    const second = browser.createCoordinator('second', { runWithLock })
    const operationGate = deferred<void>()
    const order: string[] = []

    const operations = Promise.all([
      first.runExclusive(async () => {
        order.push('first:start')
        await operationGate.promise
        order.push('first:end')
      }),
      second.runExclusive(async () => {
        order.push('second')
      }),
    ])
    await Promise.resolve()
    operationGate.resolve()
    await operations

    expect(order).toEqual(['first:start', 'first:end', 'second'])
  })

  it('runs operations directly when Web Locks are unavailable', async () => {
    const browser = createFakeBrowser()
    const first = browser.createCoordinator('first')
    const second = browser.createCoordinator('second')
    const operationGate = deferred<void>()
    const order: string[] = []

    const firstOperation = first.runExclusive(async () => {
      order.push('first:start')
      await operationGate.promise
      order.push('first:end')
    })
    const secondOperation = second.runExclusive(async () => {
      order.push('second')
    })

    await Promise.resolve()
    const orderBeforeRelease = [...order]
    operationGate.resolve()
    await Promise.all([firstOperation, secondOperation])

    expect(orderBeforeRelease).toEqual(['first:start', 'second'])
    expect(browser.storageWrites).toEqual([])
  })

  it('falls back exactly once when Web Locks reject before entering the callback', async () => {
    const browser = createFakeBrowser()
    const operation = vi.fn(async () => 'fallback-result')
    const coordinator = browser.createCoordinator('first', {
      runWithLock: vi.fn(async () => {
        throw new Error('Web Locks unavailable')
      }),
    })

    await expect(coordinator.runExclusive(operation)).resolves.toBe('fallback-result')
    expect(operation).toHaveBeenCalledOnce()
  })

  it('does not replay when Web Locks reject after the callback completes', async () => {
    const browser = createFakeBrowser()
    const lockError = new Error('Web Locks failed after callback')
    const operation = vi.fn(async () => 'operation-result')
    const coordinator = browser.createCoordinator('first', {
      runWithLock: async (_name, callback) => {
        await callback()
        throw lockError
      },
    })

    await expect(coordinator.runExclusive(operation)).rejects.toBe(lockError)
    expect(operation).toHaveBeenCalledOnce()
  })

  it('shares token changes through BroadcastChannel without writing storage', async () => {
    const browser = createFakeBrowser()
    const first = browser.createCoordinator('first')
    const second = browser.createCoordinator('second')

    const changedToken = second.waitForTokenChange('old-token', 1_000)
    first.publishToken('new-token')

    await expect(changedToken).resolves.toEqual({
      type: 'TOKEN_REFRESHED',
      accessToken: 'new-token',
    })
    expect(browser.storageWrites).toEqual([])
    expect(browser.backing.size).toBe(0)
  })

  it('distinguishes logout from a token wait timeout', async () => {
    const browser = createFakeBrowser()
    const first = browser.createCoordinator('first')
    const second = browser.createCoordinator('second')

    const logoutChange = second.waitForTokenChange('old-token', 1_000)
    first.publishLogout()

    await expect(logoutChange).resolves.toEqual({ type: 'LOGOUT' })
    await expect(second.waitForTokenChange('old-token', 0)).resolves.toEqual({
      type: 'TIMEOUT',
    })
  })

  it('ignores a token event from before the current logout generation', () => {
    const browser = createFakeBrowser()
    const first = browser.createCoordinator('first')
    const second = browser.createCoordinator('second')
    const listener = vi.fn()
    second.subscribe(listener)
    first.publishLogout()
    listener.mockClear()

    browser.broadcastChannel({
      id: 'delayed-token',
      type: 'TOKEN_REFRESHED',
      accessToken: 'stale-token',
      logoutGeneration: null,
    })

    expect(second.getLogoutGeneration()).toBe('first-event-1')
    expect(listener).not.toHaveBeenCalled()
  })

  it('uses a transient logout storage event when BroadcastChannel is blocked', () => {
    const browser = createFakeBrowser({ blockChannels: true })
    const first = browser.createCoordinator('first')
    const second = browser.createCoordinator('second')
    const firstListener = vi.fn()
    const secondListener = vi.fn()
    first.subscribe(firstListener)
    second.subscribe(secondListener)

    first.publishLogout()

    expect(firstListener).not.toHaveBeenCalled()
    expect(secondListener).toHaveBeenCalledTimes(1)
    expect(secondListener).toHaveBeenCalledWith({
      id: 'first-event-1',
      type: 'LOGOUT',
    })
    expect(browser.storageWrites).toEqual([
      {
        tabId: 'first',
        key: EVENT_KEY,
        value: JSON.stringify({ id: 'first-event-1', type: 'LOGOUT' }),
      },
    ])
    expect(browser.storageRemovals).toEqual([{ tabId: 'first', key: EVENT_KEY }])
    expect(browser.backing.has(EVENT_KEY)).toBe(false)
  })

  it('ignores malformed channel and storage payloads without throwing', () => {
    const browser = createFakeBrowser()
    const coordinator = browser.createCoordinator('listener')
    const listener = vi.fn()
    coordinator.subscribe(listener)

    expect(() => browser.broadcastChannel(null)).not.toThrow()
    expect(() =>
      browser.broadcastChannel({ id: 'missing-token', type: 'TOKEN_REFRESHED' }),
    ).not.toThrow()
    expect(() => browser.emitExternalStorage('not-json')).not.toThrow()
    expect(() =>
      browser.emitExternalStorage(
        JSON.stringify({
          id: 'storage-token',
          type: 'TOKEN_REFRESHED',
          accessToken: 'must-not-load',
        }),
      ),
    ).not.toThrow()
    expect(listener).not.toHaveBeenCalled()
  })
})

type StorageListener = (key: string, newValue: string | null) => void

function createFakeBrowser(options: { blockChannels?: boolean } = {}) {
  const backing = new Map<string, string>()
  const storageListeners = new Map<string, Set<StorageListener>>()
  const channelHub = createChannelHub()
  const storageWrites: Array<{ tabId: string; key: string; value: string }> = []
  const storageRemovals: Array<{ tabId: string; key: string }> = []

  return {
    backing,
    storageWrites,
    storageRemovals,
    broadcastChannel: channelHub.broadcast,
    emitExternalStorage(newValue: string | null) {
      emitStorage('external', EVENT_KEY, newValue)
    },
    createCoordinator(
      tabId: string,
      overrides: {
        runWithLock?: Parameters<typeof createAuthSessionCoordinator>[0]['runWithLock']
      } = {},
    ): AuthSessionCoordinator {
      const listeners = new Set<StorageListener>()
      storageListeners.set(tabId, listeners)
      let eventNumber = 0

      return createAuthSessionCoordinator({
        createEventId: () => `${tabId}-event-${++eventNumber}`,
        runWithLock: overrides.runWithLock,
        storage: {
          setItem: (key, value) => {
            storageWrites.push({ tabId, key, value })
            backing.set(key, value)
            emitStorage(tabId, key, value)
          },
          removeItem: (key) => {
            storageRemovals.push({ tabId, key })
            backing.delete(key)
            emitStorage(tabId, key, null)
          },
        },
        subscribeStorage: (listener) => {
          listeners.add(listener)
          return () => listeners.delete(listener)
        },
        createChannel: options.blockChannels
          ? () => {
              throw new Error('BroadcastChannel blocked')
            }
          : () => channelHub.open(tabId),
      })
    },
  }

  function emitStorage(sender: string, key: string, newValue: string | null) {
    for (const [tabId, listeners] of storageListeners) {
      if (tabId === sender) continue
      for (const listener of listeners) listener(key, newValue)
    }
  }
}

function createChannelHub() {
  const channels = new Set<{
    tabId: string
    onmessage: ((event: MessageEvent<unknown>) => void) | null
  }>()

  function broadcast(message: unknown, sender?: string) {
    for (const channel of channels) {
      if (channel.tabId !== sender) {
        channel.onmessage?.({ data: message } as MessageEvent<unknown>)
      }
    }
  }

  return {
    broadcast,
    open(tabId: string) {
      const channel = {
        tabId,
        onmessage: null as ((event: MessageEvent<unknown>) => void) | null,
        postMessage(message: AuthSessionEvent) {
          broadcast(message, tabId)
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

function createSharedLock() {
  let tail = Promise.resolve()

  return async <T>(_name: string, operation: () => Promise<T>): Promise<T> => {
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
