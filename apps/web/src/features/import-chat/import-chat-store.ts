import { create } from 'zustand'

type ImportChatMode = 'reparse' | 'append' | null

interface ImportChatState {
  isOpen: boolean
  conversationId: string | null
  mode: ImportChatMode
  open: (params?: { conversationId?: string; mode?: ImportChatMode }) => void
  close: () => void
}

export const useImportChatStore = create<ImportChatState>((set) => ({
  isOpen: false,
  conversationId: null,
  mode: null,
  open: (params) =>
    set({
      isOpen: true,
      conversationId: params?.conversationId ?? null,
      mode: params?.mode ?? null,
    }),
  close: () => set({ isOpen: false, conversationId: null, mode: null }),
}))
