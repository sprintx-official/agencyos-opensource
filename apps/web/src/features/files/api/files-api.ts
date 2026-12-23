import axios from 'axios'
import { api, API_BASE_URL } from '@/shared/lib/api'
import type { FileRecord } from '../types'

const publicApi = axios.create({ baseURL: API_BASE_URL })

export const filesApi = {
  list: (params: Record<string, unknown>) => api.get('/files', { params }).then((r) => r.data),

  accountOptions: () => api.get('/accounts/options').then((r) => r.data.data),

  projectOptions: () => api.get('/projects').then((r) => r.data.data),

  getDownloadUrl: (fileId: string) =>
    api
      .get<{ data: { downloadUrl: string } }>(`/files/${fileId}/download`)
      .then((r) => r.data.data.downloadUrl),

  getPreviewUrl: (fileId: string) =>
    api
      .get<{ data: { previewUrl: string } }>(`/files/${fileId}/preview`)
      .then((r) => r.data.data.previewUrl),

  remove: (fileId: string) => api.delete(`/files/${fileId}`),

  upload: (formData: FormData) =>
    api.post('/uploads', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),

  listChildren: (fileId: string) =>
    api.get<{ data: FileRecord[] }>(`/files/${fileId}/children`).then((r) => r.data.data),

  share: (fileId: string, users: { userId: string }[]) =>
    api.post<{ data: FileRecord }>(`/files/${fileId}/share`, { users }).then((r) => r.data.data),

  removeShare: (fileId: string, userId: string) => api.delete(`/files/${fileId}/share/${userId}`),

  enablePublicLink: (fileId: string, password?: string) =>
    api
      .post<{ data: { slug: string } }>(`/files/${fileId}/public`, { password })
      .then((r) => r.data.data),

  disablePublicLink: (fileId: string) => api.delete(`/files/${fileId}/public`),

  getPublicFile: (slug: string, password?: string) =>
    publicApi
      .post<{
        data: {
          id: string
          fileName: string
          fileSize: number
          mimeType: string
          fileType: string
          createdAt: string
        }
      }>(`/public/files/${slug}`, { password })
      .then((r) => r.data.data),

  getPublicFileDownload: (slug: string, password?: string) =>
    publicApi
      .post<{
        data: { downloadUrl: string; expiresAt: string }
      }>(`/public/files/${slug}/download`, { password })
      .then((r) => r.data.data),
}
