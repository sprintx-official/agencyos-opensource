import { create } from 'zustand'

interface PresenceState {
  onlineUserIds: Set<string>
  setOnlineUserIds: (ids: string[]) => void
}

export const usePresenceStore = create<PresenceState>((set) => ({
  onlineUserIds: new Set(),
  setOnlineUserIds: (ids) => set({ onlineUserIds: new Set(ids) }),
}))

export function useIsUserOnline(userId: string | null | undefined): boolean {
  return usePresenceStore((s) => (userId ? s.onlineUserIds.has(userId) : false))
}
