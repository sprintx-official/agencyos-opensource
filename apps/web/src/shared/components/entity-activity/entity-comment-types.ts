import type { MessageReferenceHydrated, UserPublic } from '@agencyos/types'

interface EntityCommentMentionData {
  userIds: string[]
  everyone: false
  here: false
}

interface EntityCommentAttachment {
  fileId: string
  fileName: string
  fileSize: number
  mimeType: string
  previewUrl?: string
}

export interface EntityCommentReaction {
  id: string
  commentId: string
  userId: string
  emoji: string
  createdAt: string
  user: UserPublic
}

export interface EntityComment {
  id: string
  authorId: string
  content: string
  createdAt: string
  updatedAt: string
  author: UserPublic
  reactions: EntityCommentReaction[]
  isInternal?: boolean
  mentions?: EntityCommentMentionData
  mentionedUsers?: UserPublic[]
  references?: MessageReferenceHydrated[]
  attachments?: EntityCommentAttachment[]
}

export interface EntityHistoryEntry {
  id: string
  action: string
  description: string | null
  createdAt: string
  user?: UserPublic | null
}

export type EntityTimelineFilter = 'all' | 'comments' | 'history'

export type EntityTimelineEvent =
  | { id: string; kind: 'history'; occurredAt: string; history: EntityHistoryEntry }
  | { id: string; kind: 'comment'; occurredAt: string; comment: EntityComment }

export interface EntityTimelinePage {
  events: EntityTimelineEvent[]
  nextCursor: string | null
}

export function flattenEntityTimelinePages(pages: EntityTimelinePage[]) {
  const events = new Map<string, EntityTimelineEvent>()
  for (const page of pages) {
    for (const event of page.events) {
      if (!events.has(event.id)) events.set(event.id, event)
    }
  }
  return [...events.values()].sort(
    (left, right) =>
      left.occurredAt.localeCompare(right.occurredAt) || left.id.localeCompare(right.id),
  )
}
