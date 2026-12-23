import { z } from 'zod'

const taskStatusEnum = z.enum(['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'])
const taskPriorityEnum = z.enum(['LOW', 'MEDIUM', 'HIGH'])
const taskTypeEnum = z.enum(['TASK', 'BUG', 'CLIENT_REQUEST'])
const recurringIntervalEnum = z.enum(['DAILY', 'WEEKLY', 'MONTHLY'])

export const createTaskSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().optional().nullable().or(z.literal('')),
  dueDate: z.string().optional().nullable().or(z.literal('')),
  priority: taskPriorityEnum.optional(),
  type: taskTypeEnum.optional(),
  status: taskStatusEnum.optional(),
  assignedToId: z.string().uuid('Assignee is required'),
  projectId: z.string().uuid().optional().nullable().or(z.literal('')),
  accountId: z.string().uuid().optional().nullable().or(z.literal('')),
  deliverableId: z.string().uuid().optional().nullable().or(z.literal('')),
  isRecurring: z.boolean().optional(),
  recurringInterval: recurringIntervalEnum.optional().nullable(),
  startDate: z.string().optional().nullable().or(z.literal('')),
  timeEstimate: z.number().min(0).max(9999).optional().nullable(),
  releaseNotes: z.string().optional().or(z.literal('')),
  demoRecordingUrl: z.string().optional().or(z.literal('')),
  stepsToReproduce: z.string().optional().nullable().or(z.literal('')),
  reproduceEvidenceUrl: z.string().optional().nullable().or(z.literal('')),
  rootCause: z.string().optional().nullable().or(z.literal('')),
  howItIsFixed: z.string().optional().nullable().or(z.literal('')),
  fixedEvidenceUrl: z.string().optional().nullable().or(z.literal('')),
})

export const updateTaskSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  priority: taskPriorityEnum.optional(),
  type: taskTypeEnum.optional(),
  status: taskStatusEnum.optional(),
  assignedToId: z.string().uuid().optional(),
  projectId: z.string().uuid().optional().nullable().or(z.literal('')),
  accountId: z.string().uuid().optional().nullable().or(z.literal('')),
  deliverableId: z.string().uuid().optional().nullable().or(z.literal('')),
  isRecurring: z.boolean().optional(),
  recurringInterval: recurringIntervalEnum.optional().nullable(),
  startDate: z.string().optional().nullable().or(z.literal('')),
  timeEstimate: z.number().min(0).max(9999).optional().nullable(),
  releaseNotes: z.string().optional().nullable().or(z.literal('')),
  demoRecordingUrl: z.string().optional().nullable().or(z.literal('')),
  stepsToReproduce: z.string().optional().nullable().or(z.literal('')),
  reproduceEvidenceUrl: z.string().optional().nullable().or(z.literal('')),
  rootCause: z.string().optional().nullable().or(z.literal('')),
  howItIsFixed: z.string().optional().nullable().or(z.literal('')),
  fixedEvidenceUrl: z.string().optional().nullable().or(z.literal('')),
})

export const updateTaskStatusSchema = z.object({
  status: taskStatusEnum,
})
