import type { UserPublic } from './user'

export interface OpportunityCommentMentions {
  userIds: string[]
  everyone: false
  here: false
}

export interface OpportunityCommentAttachmentDTO {
  fileId: string
  fileName: string
  fileSize: number
  mimeType: string
  previewUrl?: string
}

export interface OpportunityCommentReactionDTO {
  id: string
  commentId: string
  userId: string
  emoji: string
  createdAt: string
  user: UserPublic
}
