import { Prisma, TaskPriority, TaskStatus } from '@prisma/client'
import { prisma } from '../../../shared/lib/prisma'
import { activeProjectTaskFilter, taskAccessFilter } from '../../tasks/tasks.helpers'
import { agencyOsEntityUrl } from '../lib/app-url'
import { decodeCursor, keysetWhere, paginateRows } from '../lib/pagination'
import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'

const inputSchema = z.object({
  taskId: z.string().uuid().optional(),
  accountId: z.string().uuid().optional(),
  projectId: z.string().uuid().optional(),
  deliverableId: z.string().uuid().optional(),
  assignedToId: z.string().uuid().optional(),
  status: z.array(z.nativeEnum(TaskStatus)).optional(),
  priority: z.array(z.nativeEnum(TaskPriority)).optional(),
  search: z.string().trim().min(1).max(200).optional(),
  cursor: z.string().optional(),
  limit: z.number().int().min(1).max(200).default(50),
})

type Input = z.infer<typeof inputSchema>

const namedUserSelect = {
  id: true,
  firstName: true,
  lastName: true,
} satisfies Prisma.UserSelect

const taskListSelect = {
  id: true,
  title: true,
  status: true,
  priority: true,
  dueDate: true,
  completedAt: true,
  createdAt: true,
  updatedAt: true,
  assignedTo: { select: namedUserSelect },
  account: { select: { id: true, name: true } },
  project: { select: { id: true, name: true } },
  deliverable: { select: { id: true, name: true } },
} satisfies Prisma.TaskSelect

const taskDetailSelect = {
  ...taskListSelect,
  description: true,
  isRecurring: true,
  recurringInterval: true,
  assignedToId: true,
  assignedById: true,
  projectId: true,
  accountId: true,
  deliverableId: true,
  startDate: true,
  timeEstimate: true,
  releaseNotes: true,
  demoRecordingUrl: true,
  assignedBy: { select: namedUserSelect },
  checklistItems: {
    orderBy: { order: 'asc' as const },
    select: { id: true, title: true, isCompleted: true, order: true },
  },
  tags: {
    select: { tag: { select: { id: true, name: true, color: true } } },
  },
  attachments: {
    where: { deletedAt: null },
    orderBy: { createdAt: 'desc' as const },
    select: {
      id: true,
      fileName: true,
      fileSize: true,
      exactFileSize: true,
      mimeType: true,
      createdAt: true,
    },
  },
  timeEntries: {
    orderBy: [{ date: 'desc' as const }, { createdAt: 'desc' as const }],
    select: {
      id: true,
      hours: true,
      date: true,
      description: true,
      createdAt: true,
      user: { select: namedUserSelect },
    },
  },
} satisfies Prisma.TaskSelect

type TaskListRow = Prisma.TaskGetPayload<{ select: typeof taskListSelect }>
type TaskDetailRow = Prisma.TaskGetPayload<{ select: typeof taskDetailSelect }>

function userName(user: { firstName: string; lastName: string }) {
  return `${user.firstName} ${user.lastName}`.trim()
}

function mapRelation(value: { id: string; name: string } | null) {
  return value ? { id: value.id, name: value.name } : null
}

function mapTaskListItem(task: TaskListRow) {
  return {
    id: task.id,
    appUrl: agencyOsEntityUrl({ type: 'task', id: task.id }),
    title: task.title,
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate?.toISOString() ?? null,
    completedAt: task.completedAt?.toISOString() ?? null,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
    assignee: {
      id: task.assignedTo.id,
      name: userName(task.assignedTo),
    },
    account: mapRelation(task.account),
    project: mapRelation(task.project),
    deliverable: mapRelation(task.deliverable),
  }
}

function mapTaskDetail(task: TaskDetailRow) {
  return {
    ...mapTaskListItem(task),
    description: task.description,
    isRecurring: task.isRecurring,
    recurringInterval: task.recurringInterval,
    assignedToId: task.assignedToId,
    assignedById: task.assignedById,
    projectId: task.projectId,
    accountId: task.accountId,
    deliverableId: task.deliverableId,
    startDate: task.startDate?.toISOString() ?? null,
    timeEstimate: task.timeEstimate?.toString() ?? null,
    releaseNotes: task.releaseNotes,
    demoRecordingUrl: task.demoRecordingUrl,
    assignedBy: {
      id: task.assignedBy.id,
      name: userName(task.assignedBy),
    },
    checklistItems: task.checklistItems,
    tags: task.tags.map(({ tag }) => tag),
    attachments: task.attachments.map((attachment) => ({
      ...attachment,
      createdAt: attachment.createdAt.toISOString(),
    })),
    timeEntries: task.timeEntries.map((entry) => ({
      id: entry.id,
      hours: entry.hours.toString(),
      date: entry.date.toISOString(),
      description: entry.description,
      createdAt: entry.createdAt.toISOString(),
      user: { id: entry.user.id, name: userName(entry.user) },
    })),
  }
}

function accessibleWhere(input: Input, userId: string, role: string): Prisma.TaskWhereInput {
  const and: Prisma.TaskWhereInput[] = [activeProjectTaskFilter(), taskAccessFilter(userId, role)]
  if (input.accountId) and.push({ accountId: input.accountId })
  if (input.projectId) and.push({ projectId: input.projectId })
  if (input.deliverableId) and.push({ deliverableId: input.deliverableId })
  if (input.assignedToId) and.push({ assignedToId: input.assignedToId })
  if (input.status?.length) and.push({ status: { in: input.status } })
  if (input.priority?.length) and.push({ priority: { in: input.priority } })
  if (input.search) and.push({ title: { contains: input.search, mode: 'insensitive' } })
  return { deletedAt: null, AND: and }
}

type Output =
  | {
      items: ReturnType<typeof mapTaskListItem>[]
      totalCount: number
      hasMore: boolean
      nextCursor: string | null
    }
  | { task: ReturnType<typeof mapTaskDetail> }

export const getTasksTool = defineTool<Input, Output>({
  name: 'get_tasks',
  description:
    'List accessible tasks across AgencyOS or fetch one task in full. Omit taskId for a permission-scoped agency-wide list; filter by accountId, projectId, deliverableId, assignedToId, status, priority, or title search. Pass taskId for full fields, checklist, tags, attachment metadata, and time entries. OWNER and HR can see all active tasks; BD, BUILDER and TEAM_LEAD only receive tasks allowed by their normal task permissions. If hasMore is true and the user asked for all tasks, follow nextCursor until false.',
  inputSchema,
  handler: async (input, ctx) => {
    if (ctx.role === 'CLIENT') {
      return makeError('access_denied', 'This tool is not available to CLIENT users')
    }

    if (input.taskId) {
      const task = await prisma.task.findFirst({
        where: {
          id: input.taskId,
          deletedAt: null,
          AND: [activeProjectTaskFilter(), taskAccessFilter(ctx.userId, ctx.role)],
        },
        select: taskDetailSelect,
      })
      if (!task) return makeError('not_found', 'Task not found or access denied')
      return makeOk({ task: mapTaskDetail(task) })
    }

    const where = accessibleWhere(input, ctx.userId, ctx.role)
    let cursorWhere: Prisma.TaskWhereInput | null = null
    if (input.cursor) {
      const decoded = decodeCursor(input.cursor)
      if (!decoded) return makeError('invalid_cursor', 'Invalid cursor format')
      cursorWhere = keysetWhere('createdAt', decoded) as Prisma.TaskWhereInput
    }

    const findWhere: Prisma.TaskWhereInput = cursorWhere
      ? {
          ...where,
          AND: [...(where.AND as Prisma.TaskWhereInput[]), cursorWhere],
        }
      : where

    const [totalCount, rawRows] = await Promise.all([
      prisma.task.count({ where }),
      prisma.task.findMany({
        where: findWhere,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: input.limit + 1,
        select: taskListSelect,
      }),
    ])
    const rows = rawRows as TaskListRow[]
    const page = paginateRows(rows, input.limit, (task) => ({
      createdAt: task.createdAt.toISOString(),
      id: task.id,
    }))

    return makeOk({
      items: page.items.map(mapTaskListItem),
      totalCount,
      hasMore: page.hasMore,
      nextCursor: page.nextCursor,
    })
  },
})
