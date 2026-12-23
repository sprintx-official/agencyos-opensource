import { create } from 'zustand'
import type { ChatMessage } from '@/shared/lib/chat-store'
import { chatMessageFileAttachments } from '@/features/projects/components/project-chat/chat-message-render-model'
import { messageBodyToHtml } from './message-body-to-html'

export interface MessageToTaskAttachment {
  id: string
  fileName: string
  fileSize: number
  mimeType: string
}

export interface MessageToTaskDraft {
  title?: string
  description: string
  projectId?: string
  attachments: MessageToTaskAttachment[]
}

interface MessageToTaskState {
  isOpen: boolean
  draft: MessageToTaskDraft | null
  open: (message: ChatMessage, projectId?: string) => void
  close: () => void
}

export function messageToTaskDraft(message: ChatMessage, projectId?: string): MessageToTaskDraft {
  return {
    description: messageBodyToHtml(message.content),
    projectId,
    attachments: chatMessageFileAttachments(message).map((file) => ({
      id: file.fileId,
      fileName: file.fileName,
      fileSize: file.fileSize,
      mimeType: file.mimeType,
    })),
  }
}

export const useMessageToTaskStore = create<MessageToTaskState>((set) => ({
  isOpen: false,
  draft: null,
  open: (message, projectId) =>
    set({ isOpen: true, draft: messageToTaskDraft(message, projectId) }),
  close: () => set({ isOpen: false, draft: null }),
}))
