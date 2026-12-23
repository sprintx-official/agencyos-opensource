import type { UserPublic } from '@agencyos/types'
import { api } from '@/shared/lib/api'
import type { EntityTimelineFilter, EntityTimelinePage } from './entity-comment-types'

export interface UploadedAttachment {
  id: string
  fileName: string
  fileSize: number
  mimeType: string
}

export const fetchMentionables = (basePath: string) =>
  api
    .get<{ data: UserPublic[] }>(`${basePath}/comments/mentionables`)
    .then((response) => response.data.data)

export const fetchTimelinePage = async (
  basePath: string,
  filter: EntityTimelineFilter,
  cursor: string | undefined,
): Promise<EntityTimelinePage> => {
  const res = await api.get(`${basePath}/timeline`, { params: { filter, limit: 10, cursor } })
  return {
    events: Array.isArray(res.data?.data) ? res.data.data : [],
    nextCursor: typeof res.data?.nextCursor === 'string' ? res.data.nextCursor : null,
  } as EntityTimelinePage
}

export const postComment = (basePath: string, body: Record<string, unknown>) =>
  api.post(`${basePath}/comments`, body)

export const setCommentReaction = (path: string, emoji: string, reacted: boolean) =>
  reacted ? api.delete(`${path}/${encodeURIComponent(emoji)}`) : api.put(path, { emoji })

export const uploadEntityFile = (formData: FormData, onProgress: (progress: number) => void) =>
  api
    .post<{ data: UploadedAttachment[] }>('/uploads', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (event) => onProgress(Math.round((event.progress ?? 0) * 100)),
    })
    .then((response) => response.data.data)

export const attachEntityFile = (basePath: string, attachmentId: string) =>
  api.post(`${basePath}/attachments`, { attachmentId })
