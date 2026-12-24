import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AuthUser } from '@agencyos/types'
import { clearPresignedCache } from '@/features/docs/extensions/doc-image-cache'
import { publishAuthLogout, subscribeAuthSession } from './auth-session-coordinator'

interface AuthState {
  accessToken: string | null
  user: AuthUser | null
  setAuth: (token: string, user: AuthUser) => void
  setAccessToken: (token: string) => void
  setUser: (user: AuthUser) => void
  clearAuth: () => void
  logout: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      accessToken: null,
      user: null,
      setAuth: (accessToken, user) => set({ accessToken, user }),
      setAccessToken: (accessToken) => set({ accessToken }),
      setUser: (user) => set({ user }),
      clearAuth: () => {
        set({ accessToken: null, user: null })
        clearPresignedCache()
      },
      logout: () => {
        if (!get().user && !get().accessToken) return
        get().clearAuth()
        publishAuthLogout()
      },
    }),
    {
      name: 'agencyos-auth',
      partialize: (state) => ({ user: state.user }),
    },
  ),
)

subscribeAuthSession((event) => {
  if (event.type === 'TOKEN_REFRESHED') {
    if (useAuthStore.getState().user) {
      useAuthStore.getState().setAccessToken(event.accessToken)
    }
    return
  }

  useAuthStore.getState().clearAuth()
  window.location.href = '/login'
})
