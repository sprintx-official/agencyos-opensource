import { describe, expect, it, vi } from 'vitest'
import { createSafeLocalStateStorage } from './web-storage'

describe('createSafeLocalStateStorage', () => {
  it('uses the provided storage when it is available', () => {
    const backing = new Map<string, string>()
    const storage = createSafeLocalStateStorage(() => ({
      getItem: (name) => backing.get(name) ?? null,
      setItem: (name, value) => backing.set(name, value),
      removeItem: (name) => backing.delete(name),
    }))

    storage.setItem('agencyos-auth', 'stored')

    expect(backing.get('agencyos-auth')).toBe('stored')
    expect(storage.getItem('agencyos-auth')).toBe('stored')
  })

  it('falls back to memory when browser storage is unavailable', () => {
    const storage = createSafeLocalStateStorage(() => undefined)

    storage.setItem('chat-outbox', 'queued')

    expect(storage.getItem('chat-outbox')).toBe('queued')
    storage.removeItem('chat-outbox')
    expect(storage.getItem('chat-outbox')).toBeNull()
  })

  it('falls back to memory when browser storage throws', () => {
    const storage = createSafeLocalStateStorage(() => ({
      getItem: vi.fn(() => {
        throw new Error('blocked')
      }),
      setItem: vi.fn(() => {
        throw new Error('blocked')
      }),
      removeItem: vi.fn(() => {
        throw new Error('blocked')
      }),
    }))

    storage.setItem('agencyos-auth', 'session')

    expect(storage.getItem('agencyos-auth')).toBe('session')
    storage.removeItem('agencyos-auth')
    expect(storage.getItem('agencyos-auth')).toBeNull()
  })
})
