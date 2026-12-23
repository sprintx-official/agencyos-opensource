import { create } from 'zustand'
import { GHAZI_USER_ID } from '@/features/projects/ghazi'

export interface MessageReminderMember {
  id: string
  firstName: string
  lastName: string
  avatarUrl?: string | null
  role?: string | null
}

interface OpenMessageReminderInput {
  messageId: string
  position: { x: number; y: number }
  members: MessageReminderMember[]
}

interface MessageReminderState {
  isOpen: boolean
  messageId: string | null
  position: { x: number; y: number } | null
  members: MessageReminderMember[]
  open: (input: OpenMessageReminderInput) => void
  close: () => void
}

export const useMessageReminderStore = create<MessageReminderState>((set) => ({
  isOpen: false,
  messageId: null,
  position: null,
  members: [],
  open: ({ messageId, position, members }) => {
    const eligible = members.filter(
      (member) => member.id !== GHAZI_USER_ID && member.role !== 'CLIENT',
    )
    set({ isOpen: true, messageId, position, members: eligible })
  },
  close: () => set({ isOpen: false, messageId: null, position: null, members: [] }),
}))
