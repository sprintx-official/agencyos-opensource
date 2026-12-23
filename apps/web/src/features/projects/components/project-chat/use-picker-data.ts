import { useQuery } from '@tanstack/react-query'
import { api } from '@/shared/lib/api'

export interface PickerFile {
  id: string
  fileName: string
  fileSize: number
  mimeType: string
  fileType: string
  projectId: string | null
}

export interface PickerDoc {
  id: string
  title: string
  updatedAt: string
  project: { id: string; name: string } | null
}

export interface PickerBlocker {
  id: string
  title: string
  status: 'PENDING' | 'IN_PROGRESS' | 'RESOLVED'
  assignedTo: { id: string; firstName: string; lastName: string } | null
  project: { id: string; name: string } | null
}

export interface PickerTask {
  id: string
  title: string
  status: 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE'
  assignedTo: { id: string; firstName: string; lastName: string } | null
  project: { id: string; name: string } | null
}

export function useFilesPicker(params: {
  projectId: string
  query: string
  allProjects: boolean
  enabled: boolean
}) {
  const { projectId, query, allProjects, enabled } = params
  return useQuery({
    queryKey: ['picker', 'files', projectId, allProjects, query],
    queryFn: async () => {
      const res = await api.get<{ data: PickerFile[] }>(`/projects/${projectId}/files`, {
        params: { search: query || undefined, allProjects: allProjects || undefined },
      })
      return res.data.data
    },
    enabled,
    staleTime: 10_000,
  })
}

export function useBlockersPicker(params: {
  projectId: string
  query: string
  allProjects: boolean
  enabled: boolean
}) {
  const { projectId, query, allProjects, enabled } = params
  return useQuery({
    queryKey: ['picker', 'blockers', projectId, allProjects, query],
    queryFn: async () => {
      const res = await api.get<{ data: PickerBlocker[] }>(`/blockers`, {
        params: {
          projectId: allProjects ? undefined : projectId,
          search: query || undefined,
        },
      })
      return res.data.data
    },
    enabled,
    staleTime: 10_000,
  })
}

export function useTasksPicker(params: {
  projectId: string
  query: string
  allProjects: boolean
  enabled: boolean
}) {
  const { projectId, query, allProjects, enabled } = params
  return useQuery({
    queryKey: ['picker', 'tasks', projectId, allProjects, query],
    queryFn: async () => {
      const res = await api.get<{ data: PickerTask[] }>(`/tasks`, {
        params: {
          projectId: allProjects ? undefined : projectId,
          search: query || undefined,
        },
      })
      return res.data.data
    },
    enabled,
    staleTime: 10_000,
  })
}

export function useDocsPicker(params: {
  projectId: string
  query: string
  allAccessible: boolean
  enabled: boolean
}) {
  const { projectId, query, allAccessible, enabled } = params
  return useQuery({
    queryKey: ['picker', 'docs', projectId, allAccessible, query],
    queryFn: async () => {
      const res = await api.get<{ data: PickerDoc[]; meta: { total: number } }>(`/docs`, {
        params: {
          projectId: allAccessible ? undefined : projectId,
          search: query || undefined,
          allAccessible: allAccessible || undefined,
        },
      })
      return res.data.data
    },
    enabled,
    staleTime: 10_000,
  })
}
