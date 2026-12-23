import type { StateStorage } from 'zustand/middleware'

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

function createMemoryStorage(): StateStorage {
  const values = new Map<string, string>()
  return {
    getItem: (name) => values.get(name) ?? null,
    setItem: (name, value) => {
      values.set(name, value)
    },
    removeItem: (name) => {
      values.delete(name)
    },
  }
}

export function createSafeLocalStateStorage(
  getStorage: () => StorageLike | undefined = () =>
    typeof window === 'undefined' ? undefined : window.localStorage,
): StateStorage {
  const fallback = createMemoryStorage()

  const storage = (): StorageLike | undefined => {
    try {
      return getStorage()
    } catch {
      return undefined
    }
  }

  return {
    getItem: (name) => {
      const target = storage()
      if (!target) return fallback.getItem(name)
      try {
        return target.getItem(name)
      } catch {
        return fallback.getItem(name)
      }
    },
    setItem: (name, value) => {
      const target = storage()
      if (!target) {
        fallback.setItem(name, value)
        return
      }
      try {
        target.setItem(name, value)
      } catch (err) {
        // memory fallback does not survive reload — surface it so quota exhaustion is visible
        console.warn('[web-storage] localStorage.setItem failed, using memory fallback:', name, err)
        fallback.setItem(name, value)
      }
    },
    removeItem: (name) => {
      const target = storage()
      if (!target) {
        fallback.removeItem(name)
        return
      }
      try {
        target.removeItem(name)
      } catch {
        fallback.removeItem(name)
      }
    },
  }
}

export const safeLocalStateStorage = createSafeLocalStateStorage()
