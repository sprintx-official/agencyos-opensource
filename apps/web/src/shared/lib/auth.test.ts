import type { AuthUser } from '@agencyos/types'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthSessionEvent } from './auth-session-coordinator'

const authSessionMocks = vi.hoisted(() => {
  let listener: ((event: AuthSessionEvent) => void) | null = null

  return {
    publishAuthLogout: vi.fn(),
    subscribeAuthSession: vi.fn((next: (event: AuthSessionEvent) => void) => {
      listener = next
      return vi.fn()
    }),
    emit(event: AuthSessionEvent) {
      listener?.(event)
    },
  }
})

const clearPresignedCache = vi.hoisted(() => vi.fn())

vi.mock('./auth-session-coordinator', () => ({
  publishAuthLogout: authSessionMocks.publishAuthLogout,
  subscribeAuthSession: authSessionMocks.subscribeAuthSession,
}))

vi.mock('@/features/docs/extensions/doc-image-cache', () => ({
  clearPresignedCache,
}))

let useAuthStore: (typeof import('./auth'))['useAuthStore']

const user: AuthUser = {
  id: 'user-1',
  email: 'owner@example.com',
  firstName: 'Owner',
  lastName: 'User',
  avatarUrl: null,
  role: 'OWNER',
}

beforeAll(async () => {
  const storage = createMemoryStorage()
  vi.stubGlobal('window', {
    localStorage: storage,
    location: { href: '/dashboard' },
  })
  vi.stubGlobal('localStorage', storage)
  ;({ useAuthStore } = await import('./auth'))
})

beforeEach(() => {
  localStorage.clear()
  window.location.href = '/dashboard'
  useAuthStore.setState({ accessToken: null, user: null })
  authSessionMocks.publishAuthLogout.mockClear()
  clearPresignedCache.mockClear()
})

describe('auth store session coordination', () => {
  it('stores a remotely refreshed token only in memory', () => {
    useAuthStore.getState().setAuth('expired-token', user)

    authSessionMocks.emit({
      id: 'remote-token',
      type: 'TOKEN_REFRESHED',
      accessToken: 'fresh-token',
      logoutGeneration: null,
    })

    expect(useAuthStore.getState()).toMatchObject({
      accessToken: 'fresh-token',
      user,
    })
    expect(authSessionMocks.subscribeAuthSession).toHaveBeenCalledOnce()
    expect(localStorage.getItem('agencyos-auth')).not.toContain('fresh-token')
    expect(authSessionMocks.publishAuthLogout).not.toHaveBeenCalled()
  })

  it('clears auth from a remote logout without republishing it', () => {
    useAuthStore.getState().setAuth('access-token', user)

    authSessionMocks.emit({ id: 'remote-logout', type: 'LOGOUT' })

    expect(useAuthStore.getState()).toMatchObject({
      accessToken: null,
      user: null,
    })
    expect(clearPresignedCache).toHaveBeenCalledOnce()
    expect(authSessionMocks.publishAuthLogout).not.toHaveBeenCalled()
    expect(window.location.href).toBe('/login')
  })

  it('ignores a refreshed-token event after remote logout', () => {
    useAuthStore.getState().setAuth('access-token', user)

    authSessionMocks.emit({ id: 'remote-logout', type: 'LOGOUT' })
    authSessionMocks.emit({
      id: 'late-token',
      type: 'TOKEN_REFRESHED',
      accessToken: 'must-not-restore',
      logoutGeneration: null,
    })

    expect(useAuthStore.getState()).toMatchObject({
      accessToken: null,
      user: null,
    })
  })

  it('publishes a local logout exactly once', () => {
    useAuthStore.getState().setAuth('access-token', user)

    useAuthStore.getState().logout()
    useAuthStore.getState().logout()

    expect(useAuthStore.getState()).toMatchObject({
      accessToken: null,
      user: null,
    })
    expect(clearPresignedCache).toHaveBeenCalledOnce()
    expect(authSessionMocks.publishAuthLogout).toHaveBeenCalledOnce()
  })
})

function createMemoryStorage(): Storage {
  const values = new Map<string, string>()

  return {
    get length() {
      return values.size
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => {
      values.delete(key)
    },
    setItem: (key, value) => {
      values.set(key, value)
    },
  }
}
