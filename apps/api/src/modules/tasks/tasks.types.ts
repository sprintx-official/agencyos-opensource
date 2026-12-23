import type { z } from 'zod'
import type { updateTaskSchema } from '@agencyos/validation'

export type UpdateTaskData = z.infer<typeof updateTaskSchema>

export interface ListTasksFilters {
  status?: string
  type?: string
  assignedToId?: string
  projectId?: string
  accountId?: string
  deliverableId?: string
  priority?: string
  search?: string
  sortBy?: string
  sortOrder?: string
  page?: number
  limit?: number
  clientProjectIds?: readonly string[]
}

export type CreateTaskData = {
  title: string
  description?: string
  dueDate?: string
  priority?: string
  type?: string
  status?: string
  assignedToId?: string
  projectId?: string
  accountId?: string
  deliverableId?: string
  isRecurring?: boolean
  recurringInterval?: string
  startDate?: string
  timeEstimate?: number
  releaseNotes?: string
  demoRecordingUrl?: string
  stepsToReproduce?: string
  reproduceEvidenceUrl?: string
  rootCause?: string
  howItIsFixed?: string
  fixedEvidenceUrl?: string
}
