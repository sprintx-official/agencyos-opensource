import { api } from '@/shared/lib/api'
import type {
  TaskChecklistItemInfo,
  TaskTagInfo,
  TaskAttachmentInfo,
  TaskTimeEntryInfo,
  ActiveTaskTimerInfo,
  TaskInfo,
  ProjectMemberInfo,
  User,
} from '@agencyos/types'
import type { ProjectInfo, AccountInfo } from './types'

export const createChecklistItem = (taskId: string, title: string) =>
  api.post<{ data: TaskChecklistItemInfo }>(`/tasks/${taskId}/checklist`, { title })

export const updateChecklistItem = (
  taskId: string,
  itemId: string,
  data: { title?: string; isCompleted?: boolean },
) => api.put<{ data: TaskChecklistItemInfo }>(`/tasks/${taskId}/checklist/${itemId}`, data)

export const deleteChecklistItem = (taskId: string, itemId: string) =>
  api.delete(`/tasks/${taskId}/checklist/${itemId}`)

export const addTaskTag = (taskId: string, tagId: string) =>
  api.post<{ data: TaskTagInfo }>(`/tasks/${taskId}/tags`, { tagId })

export const removeTaskTag = (taskId: string, tagId: string) =>
  api.delete(`/tasks/${taskId}/tags/${tagId}`)

export const attachFileToTask = (taskId: string, attachmentId: string) =>
  api.post<{ data: TaskAttachmentInfo }>(`/tasks/${taskId}/attachments`, { attachmentId })

export const detachFileFromTask = (taskId: string, attachmentId: string) =>
  api.delete(`/tasks/${taskId}/attachments/${attachmentId}`)

export const logTaskTime = (
  taskId: string,
  data: { hours: number; date: string; description?: string; userId?: string },
) => api.post<{ data: TaskTimeEntryInfo }>(`/tasks/${taskId}/time-entries`, data)

export const updateTaskTime = (
  taskId: string,
  entryId: string,
  data: { hours?: number; date?: string; description?: string; userId?: string },
) => api.put<{ data: TaskTimeEntryInfo }>(`/tasks/${taskId}/time-entries/${entryId}`, data)

export const deleteTaskTime = (taskId: string, entryId: string) =>
  api.delete(`/tasks/${taskId}/time-entries/${entryId}`)

export const getTaskActiveTimers = (taskId: string) =>
  api.get<{ data: ActiveTaskTimerInfo[] }>(`/tasks/${taskId}/time-entries/active-timers`)

export const startTaskTimer = (taskId: string) =>
  api.post<{ data: ActiveTaskTimerInfo }>(`/tasks/${taskId}/time-entries/timer/start`)

export const stopTaskTimer = (taskId: string, userId?: string) =>
  api.post<{ data: TaskTimeEntryInfo }>(`/tasks/${taskId}/time-entries/timer/stop`, { userId })

export const getTimeLogTaskOptions = (assignedToId: string) =>
  api.get<{
    data: Pick<TaskInfo, 'id' | 'title' | 'status' | 'project' | 'account'>[]
  }>('/tasks/time-log-options', { params: { assignedToId } })

export const listTags = () =>
  api.get<{ data: { id: string; name: string; color: string }[] }>('/accounts/meta/tags')

export const createTag = (name: string) =>
  api.post<{ data: { id: string; name: string; color: string } }>('/accounts/meta/tags', { name })

export const fetchTask = (taskId: string) =>
  api.get<{ data: TaskInfo }>(`/tasks/${taskId}`).then((r) => r.data.data)

export const fetchTaskResponse = (taskId: string) => api.get(`/tasks/${taskId}`)

export const createTask = (body: Record<string, unknown>) =>
  api.post<{ data: { id: string } }>('/tasks', body)

export const updateTask = (id: string, data: Record<string, unknown>) =>
  api.put<{ data: TaskInfo }>(`/tasks/${id}`, data)

export const updateTaskStatus = (id: string, status: string) =>
  api.patch(`/tasks/${id}/status`, { status })

export const deleteTask = (id: string) => api.delete(`/tasks/${id}`)

export const fetchTasks = (params: Record<string, string>) =>
  api.get<{ data: TaskInfo[] }>('/tasks', { params }).then((r) => r.data)

export const fetchKanbanPage = <T>(queryString: string) =>
  api.get<T>(`/tasks/kanban?${queryString}`).then((r) => r.data)

export const fetchProjects = () => api.get<{ data: ProjectInfo[] }>('/projects').then((r) => r.data)

export const fetchAccounts = () => api.get<{ data: AccountInfo[] }>('/accounts').then((r) => r.data)

export const fetchProjectOptions = () =>
  api.get<{ data: { id: string; name: string }[] }>('/projects/options').then((r) => r.data.data)

export const fetchAccountOptions = () =>
  api.get<{ data: { id: string; name: string }[] }>('/accounts/options').then((r) => r.data.data)

export const fetchProjectDeliverables = async (projectId: string) => {
  const response = await api.get(`/projects/${projectId}/deliverables`)
  const raw = response.data?.data
  return Array.isArray(raw) ? (raw as { id: string; name: string }[]) : []
}

export const fetchProjectMembers = (projectId: string) =>
  api.get<{ data: ProjectMemberInfo[] }>(`/projects/${projectId}/members`).then((r) => r.data.data)

export const fetchTaskAssignableUsers = () =>
  api
    .get<{ data: User[] }>('/users', {
      params: { role: ['OWNER', 'BD', 'BD_MANAGER', 'BD_INTERN', 'BUILDER'] },
      paramsSerializer: { indexes: null },
    })
    .then((r) => r.data.data)

export const fetchPickerFiles = async (params: Record<string, string>) => {
  const res = await api.get('/files', { params })
  const raw = res.data?.data
  return Array.isArray(raw) ? raw : []
}

export const fetchFilePreviewUrl = (fileId: string) =>
  api
    .get<{ data: { previewUrl: string } }>(`/files/${fileId}/preview`)
    .then((r) => r.data.data.previewUrl)

export const uploadTaskFiles = (formData: FormData) =>
  api
    .post<{ data: { id: string }[] }>('/uploads', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    .then((r) => r.data.data)
