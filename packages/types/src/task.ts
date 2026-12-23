import type { UserPublic, UserSummary } from './user'
import type { ProjectStatus } from './project'

export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE'
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH'
export type TaskType = 'TASK' | 'BUG' | 'CLIENT_REQUEST'
export type RecurringInterval = 'DAILY' | 'WEEKLY' | 'MONTHLY'

/** Time a task spent in one status, derived from its recorded status transitions. */
export interface TaskStatusDurationInfo {
  status: TaskStatus
  ms: number
}

export interface TaskChecklistItemInfo {
  id: string
  taskId: string
  title: string
  isCompleted: boolean
  order: number
  createdAt: string
  updatedAt: string
}

export interface TaskTagInfo {
  taskId: string
  tagId: string
  tag: {
    id: string
    name: string
    color: string
  }
}

export interface TaskAttachmentInfo {
  id: string
  fileName: string
  fileSize: number
  mimeType: string
  storageKey: string
  storageUrl: string
  fileType: string
  taskId: string
  uploadedBy?: { id: string; firstName: string; lastName: string } | null
  createdAt: string
}

export interface TaskTimeEntryInfo {
  id: string
  taskId: string
  userId: string
  hours: number
  date: string
  description: string | null
  user?: { id: string; firstName: string; lastName: string } | null
  createdAt: string
}

export interface ActiveTaskTimerInfo {
  id: string
  taskId: string
  userId: string
  startedAt: string
  user?: { id: string; firstName: string; lastName: string } | null
  task?: { id: string; title: string } | null
}

export interface TaskInfo {
  id: string
  title: string
  description: string | null
  status: TaskStatus
  priority: TaskPriority
  type: TaskType
  dueDate: string | null
  startDate: string | null
  timeEstimate: number | null
  releaseNotes: string | null
  demoRecordingUrl: string | null
  stepsToReproduce: string | null
  reproduceEvidenceUrl: string | null
  rootCause: string | null
  howItIsFixed: string | null
  fixedEvidenceUrl: string | null
  isRecurring: boolean
  recurringInterval: RecurringInterval | null
  assignedToId: string
  assignedById: string
  projectId: string | null
  deliverableId: string | null
  accountId: string | null
  completedAt: string | null
  createdAt: string
  updatedAt: string
  assignedTo?: UserSummary | null
  assignedBy?: UserPublic | null
  project?: { id: string; name: string; status?: ProjectStatus } | null
  deliverable?: { id: string; name: string } | null
  account?: { id: string; name: string } | null
  checklistItems?: TaskChecklistItemInfo[]
  tags?: TaskTagInfo[]
  attachments?: TaskAttachmentInfo[]
  timeEntries?: TaskTimeEntryInfo[]
  statusDurations?: TaskStatusDurationInfo[]
  /** Support requests this task is linked to; one fix can close more than one. */
}
