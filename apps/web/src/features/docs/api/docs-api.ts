import { api } from '@/shared/lib/api'
import type { DocInfo, DocTagInfo } from '@agencyos/types'

export const docsApi = {
  list: (params?: Record<string, string | boolean | undefined>) =>
    api
      .get<{ data: DocInfo[]; meta?: { total: number } }>('/docs', { params })
      .then((r) => r.data.data),

  listPage: (params?: Record<string, string | number | boolean | undefined>) =>
    api
      .get<{ data: DocInfo[]; meta: { total: number; take: number; skip: number } }>('/docs', {
        params,
      })
      .then((r) => r.data),

  get: (docId: string) => api.get<{ data: DocInfo }>(`/docs/${docId}`).then((r) => r.data.data),

  create: (data: {
    title: string
    content?: string
    projectId?: string | null
    accountId?: string | null
    deliverableId?: string | null
    parentId?: string | null
    isPinned?: boolean
    tagIds?: string[]
    shareWith?: { userId: string; permission: 'VIEW' | 'EDIT' }[]
  }) => api.post<{ data: DocInfo }>('/docs', data).then((r) => r.data.data),

  update: (docId: string, data: Record<string, unknown>) =>
    api.put<{ data: DocInfo }>(`/docs/${docId}`, data).then((r) => r.data.data),

  delete: (docId: string) => api.delete(`/docs/${docId}`),

  share: (docId: string, users: { userId: string; permission: 'VIEW' | 'EDIT' }[]) =>
    api.post<{ data: DocInfo }>(`/docs/${docId}/share`, { users }).then((r) => r.data.data),

  updateShare: (docId: string, userId: string, permission: 'VIEW' | 'EDIT') =>
    api.put(`/docs/${docId}/share/${userId}`, { permission }),

  removeShare: (docId: string, userId: string) => api.delete(`/docs/${docId}/share/${userId}`),

  enablePublicLink: (docId: string, password?: string) =>
    api
      .post<{ data: { slug: string } }>(`/docs/${docId}/public`, { password })
      .then((r) => r.data.data),

  disablePublicLink: (docId: string) => api.delete(`/docs/${docId}/public`),

  getPublicDoc: (slug: string, password?: string) =>
    api
      .post<{
        data: { id: string; title: string; content: string; updatedAt: string }
      }>(`/public/docs/${slug}`, { password })
      .then((r) => r.data.data),

  listTags: () => api.get<{ data: DocTagInfo[] }>('/docs/tags').then((r) => r.data.data),

  createTag: (data: { name: string; color?: string | null }) =>
    api.post<{ data: DocTagInfo }>('/docs/tags', data).then((r) => r.data.data),

  updateTag: (tagId: string, data: { name?: string; color?: string | null }) =>
    api.put<{ data: DocTagInfo }>(`/docs/tags/${tagId}`, data).then((r) => r.data.data),

  deleteTag: (tagId: string) => api.delete(`/docs/tags/${tagId}`),

  shareTag: (tagId: string, users: { userId: string; permission: 'VIEW' | 'EDIT' }[]) =>
    api.post(`/docs/tags/${tagId}/share`, { users }),

  getTagShares: (tagId: string) =>
    api
      .get<{
        data: {
          id: string
          tagId: string
          userId: string
          permission: string
          user?: { id: string; firstName: string; lastName: string } | null
        }[]
      }>(`/docs/tags/${tagId}/shares`)
      .then((r) => r.data.data),

  removeTagShare: (tagId: string, userId: string) =>
    api.delete(`/docs/tags/${tagId}/share/${userId}`),

  assignTag: (docId: string, tagId: string) =>
    api.post<{ data: DocInfo }>(`/docs/${docId}/tags`, { tagId }).then((r) => r.data.data),

  removeTag: (docId: string, tagId: string) =>
    api.delete<{ data: DocInfo }>(`/docs/${docId}/tags/${tagId}`).then((r) => r.data.data),

  getChildren: (docId: string) =>
    api.get<{ data: DocInfo[] }>(`/docs/${docId}/children`).then((r) => r.data.data),

  getBreadcrumbs: (docId: string) =>
    api
      .get<{ data: { id: string; title: string }[] }>(`/docs/${docId}/breadcrumbs`)
      .then((r) => r.data.data),

  importDocs: (input: {
    file: File
    parentId?: string | null
    projectId?: string | null
    accountId?: string | null
    deliverableId?: string | null
    tagIds?: string[]
  }) => {
    const fd = new FormData()
    fd.append('file', input.file)
    if (input.parentId) fd.append('parentId', input.parentId)
    if (input.projectId) fd.append('projectId', input.projectId)
    if (input.accountId) fd.append('accountId', input.accountId)
    if (input.deliverableId) fd.append('deliverableId', input.deliverableId)
    if (input.tagIds?.length) fd.append('tagIds', JSON.stringify(input.tagIds))
    return api
      .post<{
        data: {
          createdDocIds: string[]
          skipped: { title: string; reason: string }[]
          warnings: string[]
          imageCount: number
        }
      }>('/docs/import', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      .then((r) => r.data.data)
  },
}
