import { api } from '@/shared/lib/api'

export interface TrashItem {
  id: string
  name: string
  deletedAt: string
  childCounts: Record<string, number> | null
}

export type TrashData = Record<string, TrashItem[]>

export const trashApi = {
  list: () => api.get<{ data: TrashData }>('/trash').then((r) => r.data.data),

  getChildren: (entityType: string, id: string) =>
    api
      .get<{ data: Record<string, unknown[]> }>(`/trash/${entityType}/${id}/children`)
      .then((r) => r.data.data),

  restore: (entityType: string, id: string) => api.post(`/trash/${entityType}/${id}/restore`),

  permanentDelete: (entityType: string, id: string) => api.delete(`/trash/${entityType}/${id}`),
}
