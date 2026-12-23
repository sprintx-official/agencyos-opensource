import { create } from 'zustand'
import type { ChatMessage, ChatUser } from '@/shared/lib/chat-store'

type ForwardSourceMember = { user: ChatUser; isOnline: boolean }

interface ForwardMessageState {
  isOpen: boolean
  sourceMessage: ChatMessage | null
  sourceMembers: ForwardSourceMember[]
  open: (message: ChatMessage, members?: ForwardSourceMember[]) => void
  close: () => void
}

export const useForwardMessageStore = create<ForwardMessageState>((set) => ({
  isOpen: false,
  sourceMessage: null,
  sourceMembers: [],
  open: (message, members) =>
    set({ isOpen: true, sourceMessage: message, sourceMembers: members ?? [] }),
  close: () => set({ isOpen: false, sourceMessage: null, sourceMembers: [] }),
}))
