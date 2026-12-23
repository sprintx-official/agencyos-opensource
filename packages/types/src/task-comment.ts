import type { MessageReferenceHydrated } from './message'
import type { UserPublic } from './user'

export interface TaskCommentMentions {
  userIds: string[]
  everyone: false
  here: false
}

export interface TaskCommentAttachmentDTO {
  fileId: string
  fileName: string
  fileSize: number
  mimeType: string
  previewUrl?: string
}

export interface TaskCommentReactionDTO {
  id: string
  commentId: string
  userId: string
  emoji: string
  createdAt: string
  user: UserPublic
}

export interface TaskCommentDTO {
  id: string
  taskId: string
  authorId: string
  content: string
  createdAt: string
  updatedAt: string
  author: UserPublic
  reactions: TaskCommentReactionDTO[]
  mentions?: TaskCommentMentions
  mentionedUsers?: UserPublic[]
  references?: MessageReferenceHydrated[]
  attachments?: TaskCommentAttachmentDTO[]
}
