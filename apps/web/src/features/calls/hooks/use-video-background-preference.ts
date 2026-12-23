import { useEffect } from 'react'
import { useAuthStore } from '@/shared/lib/auth'
import { getVideoBackgroundPreference } from '../api/huddle-client'
import { useHuddleStore } from '../store/huddle-store'
import { hydrateVideoBackgroundPreference } from '../lib/video-background-hydration'

const hydratedUserIds = new Set<string>()

export function useVideoBackgroundPreference(): void {
  const userId = useAuthStore((state) => state.user?.id)

  useEffect(() => {
    if (!userId || hydratedUserIds.has(userId)) return
    hydratedUserIds.add(userId)
    let active = true
    void hydrateVideoBackgroundPreference({
      load: getVideoBackgroundPreference,
      getLocal: () => useHuddleStore.getState().videoBackgroundPreference,
      commit: (preference) => {
        if (active && useAuthStore.getState().user?.id === userId) {
          useHuddleStore.getState().setVideoBackgroundPreference(preference)
        }
      },
    })
    return () => {
      active = false
    }
  }, [userId])
}
