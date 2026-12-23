import { create } from 'zustand'

interface PinnedState {
  pinnedIds: Set<string>
  setPinnedIds: (ids: string[]) => void
  add: (id: string) => void
  remove: (id: string) => void
}

export const usePinnedConversationsStore = create<PinnedState>((set) => ({
  pinnedIds: new Set(),
  setPinnedIds: (ids) => set({ pinnedIds: new Set(ids) }),
  add: (id) =>
    set((s) => {
      const next = new Set(s.pinnedIds)
      next.add(id)
      return { pinnedIds: next }
    }),
  remove: (id) =>
    set((s) => {
      const next = new Set(s.pinnedIds)
      next.delete(id)
      return { pinnedIds: next }
    }),
}))
