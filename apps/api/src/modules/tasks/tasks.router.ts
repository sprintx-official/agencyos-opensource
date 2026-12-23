import { Router, Response, NextFunction } from 'express'
import { BD_ROLES } from '@agencyos/types'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import { createTaskSchema, updateTaskSchema, updateTaskStatusSchema } from '@agencyos/validation'
import { logger } from '../../shared/lib/logger'
import { withSignedAvatars } from '../../shared/middleware/sign-avatars'
import { clientGate, type ClientGateRequest } from '../../shared/middleware/client-gate'
import { checklistRouter } from './checklist.router'
import { tagsRouter } from './tags.router'
import { timeEntriesRouter } from './time-entries.router'
import { attachmentsRouter } from './attachments.router'
import { taskCommentsRouter } from './task-comments.router'
import { taskTimelineRouter } from './task-timeline.router'
import * as tasksService from './tasks.service'
import { loadStatusDurations } from './task-status-durations'
import * as tasksKanbanService from './tasks.kanban-service'
import * as tasksDeleteService from './tasks.delete.service'
import * as timeLogOptionsService from './tasks.time-log-options.service'
import { TaskScopeError } from './tasks.scope'
import { taskDescriptionHistoryRouter } from './task-description-history.router'

export const taskRouter = Router()

function parseStringList(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(parseStringList)
  if (typeof value !== 'string') return []
  return value
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean)
}

function parseBoolean(value: unknown): boolean | undefined {
  if (value === 'true') return true
  if (value === 'false') return false
  return undefined
}

taskRouter.use(authenticate)
taskRouter.use(clientGate({ allow: 'both' }))

taskRouter.use((req: AuthRequest, res: Response, next: NextFunction) => {
  if (req.user?.role === 'CLIENT' && req.method !== 'GET') {
    res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Read-only' } })
    return
  }
  next()
})

taskRouter.use('/:id/description-history', taskDescriptionHistoryRouter)
taskRouter.use('/:id/checklist', guardTaskAccess, checklistRouter)
taskRouter.use('/:id/tags', guardTaskAccess, tagsRouter)
taskRouter.use('/:id/time-entries', timeEntriesRouter)
taskRouter.use('/:id/attachments', guardTaskAccess, attachmentsRouter)
taskRouter.use('/:id/comments', guardTaskAccess, taskCommentsRouter)
taskRouter.use('/:id/timeline', guardTaskAccess, taskTimelineRouter)

async function guardTaskAccess(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  const ctx = { userId: req.user!.userId, role: req.user!.role }
  const task = await tasksService.findAccessibleTask(ctx, req.params.id as string)
  if (!task) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Task not found' } })
    return
  }
  if (req.method !== 'GET' && !(await tasksService.canWriteTask(ctx, task))) {
    res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Task is read-only' } })
    return
  }
  if (req.user!.role === 'CLIENT') {
    const allowed = (req as ClientGateRequest).clientProjectIds ?? []
    if (!task.projectId || !allowed.includes(task.projectId)) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Task not found' } })
      return
    }
  }
  next()
}

taskRouter.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const page = parseInt(req.query.page as string) || 1
    const limit = Math.min(parseInt(req.query.limit as string) || 500, 500)
    const clientProjectIds = (req as ClientGateRequest).clientProjectIds
    const { tasks, pagination } = await tasksService.listTasks(
      { userId: req.user!.userId, role: req.user!.role },
      {
        status: req.query.status as string | undefined,
        assignedToId: req.query.assignedToId as string | undefined,
        projectId: req.query.projectId as string | undefined,
        accountId: req.query.accountId as string | undefined,
        deliverableId: req.query.deliverableId as string | undefined,
        priority: req.query.priority as string | undefined,
        type: req.query.type as string | undefined,
        search: req.query.search as string | undefined,
        sortBy: req.query.sortBy as string | undefined,
        sortOrder: req.query.sortOrder as string | undefined,
        page,
        limit,
        clientProjectIds,
      },
    )
    res.json({ data: await withSignedAvatars(tasks), pagination })
  } catch (err) {
    logger.error(err, 'Failed to list tasks')
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to list tasks' } })
  }
})

taskRouter.get('/kanban', async (req: AuthRequest, res: Response) => {
  try {
    const limit = Math.min(parseInt(req.query.limit as string) || 30, 100)
    const offset = Math.max(parseInt(req.query.offset as string) || 0, 0)
    const clientProjectIds = (req as ClientGateRequest).clientProjectIds
    const data = await tasksKanbanService.listKanbanTasks(
      { userId: req.user!.userId, role: req.user!.role },
      {
        assignedToIds: parseStringList(req.query.assignedToIds),
        accountId: req.query.accountId as string | undefined,
        projectIds: parseStringList(req.query.projectIds),
        priorities: parseStringList(req.query.priorities),
        statuses: parseStringList(req.query.statuses),
        columns: parseStringList(req.query.columns),
        search: req.query.search as string | undefined,
        sortBy: req.query.sortBy as string | undefined,
        sortOrder: req.query.sortOrder as string | undefined,
        offset,
        limit,
        clientProjectIds,
        showCompletedProjects: parseBoolean(req.query.showCompletedProjects),
      },
    )
    const signed = Object.fromEntries(
      await Promise.all(
        Object.entries(data).map(async ([status, column]) => [
          status,
          { ...column, tasks: await withSignedAvatars(column.tasks) },
        ]),
      ),
    )
    res.json({ data: signed })
  } catch (err) {
    logger.error(err, 'Failed to list kanban tasks')
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to list kanban tasks' } })
  }
})

taskRouter.get('/time-log-options', async (req: AuthRequest, res: Response) => {
  try {
    const assignedToId = req.query.assignedToId as string | undefined
    if (!assignedToId) {
      res
        .status(400)
        .json({ error: { code: 'INVALID_PARAMS', message: 'assignedToId is required' } })
      return
    }
    const tasks = await timeLogOptionsService.listTimeLogTaskOptions(
      { userId: req.user!.userId, role: req.user!.role },
      assignedToId,
    )
    if (!tasks) {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Not allowed' } })
      return
    }
    res.json({ data: await withSignedAvatars(tasks) })
  } catch (err) {
    logger.error(err, 'Failed to list time-log task options')
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to list task options' } })
  }
})

taskRouter.get('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const task = await tasksService.getTaskById(
      { userId: req.user!.userId, role: req.user!.role },
      req.params.id as string,
    )
    if (!task) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Task not found' } })
      return
    }
    if (req.user!.role === 'CLIENT') {
      const allowed = (req as ClientGateRequest).clientProjectIds ?? []
      if (!task.projectId || !allowed.includes(task.projectId)) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Task not found' } })
        return
      }
    }
    res.json({
      data: await withSignedAvatars({
        ...task,
        statusDurations: await loadStatusDurations(task),
      }),
    })
  } catch (err) {
    logger.error(err, 'Failed to get task')
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to get task' } })
  }
})

taskRouter.post(
  '/',
  requireRole('OWNER', ...BD_ROLES, 'BUILDER'),
  validate(createTaskSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const task = await tasksService.createTask(
        { userId: req.user!.userId, role: req.user!.role },
        req.body,
      )
      res.status(201).json({ data: await withSignedAvatars(task) })
    } catch (err) {
      if (err instanceof TaskScopeError) {
        const status =
          err.code === 'INVALID_DELIVERABLE' ? 404 : err.code === 'DELIVERABLE_CLOSED' ? 409 : 403
        res.status(status).json({ error: { code: err.code, message: err.message } })
        return
      }
      logger.error(err, 'Failed to create task')
      res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to create task' } })
    }
  },
)

taskRouter.put('/:id', validate(updateTaskSchema), async (req: AuthRequest, res: Response) => {
  try {
    const { task, nextTaskId, reason } = await tasksService.updateTask(
      { userId: req.user!.userId, role: req.user!.role },
      req.params.id as string,
      req.body,
    )
    if (reason === 'NOT_FOUND') {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Task not found' } })
      return
    }
    if (reason === 'FORBIDDEN') {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Task is read-only' } })
      return
    }
    res.json({ data: await withSignedAvatars(task), nextTaskId })
  } catch (err) {
    if (err instanceof TaskScopeError) {
      const status = err.code === 'INVALID_DELIVERABLE' ? 404 : 403
      res.status(status).json({ error: { code: err.code, message: err.code } })
      return
    }
    logger.error(err, 'Failed to update task')
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to update task' } })
  }
})

taskRouter.patch(
  '/:id/status',
  validate(updateTaskStatusSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const { task, nextTaskId, reason } = await tasksService.updateTaskStatus(
        { userId: req.user!.userId, role: req.user!.role },
        req.params.id as string,
        req.body.status,
      )
      if (reason === 'NOT_FOUND') {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Task not found' } })
        return
      }
      if (reason === 'FORBIDDEN') {
        res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Task is read-only' } })
        return
      }
      res.json({ data: await withSignedAvatars(task), nextTaskId })
    } catch (err) {
      logger.error(err, 'Failed to update task status')
      res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to update task status' } })
    }
  },
)

taskRouter.delete('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const { reason } = await tasksDeleteService.deleteTask(
      { userId: req.user!.userId, role: req.user!.role },
      req.params.id as string,
    )
    if (reason === 'NOT_FOUND') {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Task not found' } })
      return
    }
    res.json({ data: { message: 'Task deleted' } })
  } catch (err) {
    logger.error(err, 'Failed to delete task')
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Failed to delete task' } })
  }
})
