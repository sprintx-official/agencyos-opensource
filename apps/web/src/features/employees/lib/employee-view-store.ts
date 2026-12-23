import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { safeLocalStateStorage } from '@/shared/lib/web-storage'

export type EmployeeView = 'table' | 'cards'

type EmployeeViewState = {
  view: EmployeeView
  setView: (view: EmployeeView) => void
}

export const useEmployeeViewStore = create<EmployeeViewState>()(
  persist(
    (set) => ({
      view: 'table',
      setView: (view) => set({ view }),
    }),
    {
      name: 'agencyos-employees-view',
      storage: createJSONStorage(() => safeLocalStateStorage),
    },
  ),
)
