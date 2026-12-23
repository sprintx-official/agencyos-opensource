import { Router, Response } from 'express'
import { BD_ROLES } from '@agencyos/types'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import {
  createProjectSchema,
  updateProjectSchema,
  addProjectMemberSchema,
  updateProjectMemberSchema,
  quickCreateProjectSchema,
} from '@agencyos/validation'
import { logger } from '../../shared/lib/logger'
import { logActivity } from '../../shared/lib/activity'
import { withSignedAvatars } from '../../shared/middleware/sign-avatars'
import { clientGate, type ClientGateRequest } from '../../shared/middleware/client-gate'
import * as projectsService from './projects.service'
import * as memberService from './projects.member-management'
import { listProjectOptions } from './projects.options'
import { projectAvatarRouter } from './projects.avatar.router'
import { withPhotoAccess } from './projects.avatar.service'

export const projectRouter = Router()
projectRouter.use(authenticate)
projectRouter.use(projectAvatarRouter)

projectRouter.get(
  '/options',
  clientGate({ allow: 'both' }),
  async (req: AuthRequest, res: Response) => {
    try {
      const clientProjectIds = (req as ClientGateRequest).clientProjectIds
      const options = await listProjectOptions({
        userId: req.user!.userId,
        role: req.user!.role,
        clientProjectIds,
      })
      res.json({ data: options })
    } catch (err) {
      logger.error(err)
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch project options' } })
    }
  },
)

projectRouter.get('/', clientGate({ allow: 'both' }), async (req: AuthRequest, res: Response) => {
  try {
    const page = parseInt(req.query.page as string) || 1
    const limit = Math.min(parseInt(req.query.limit as string) || 50, 100)
    const clientProjectIds = (req as ClientGateRequest).clientProjectIds
    const { projects, total } = await projectsService.listProjects({
      userId: req.user!.userId,
      role: req.user!.role,
      page,
      limit,
      status: req.query.status as string | undefined,
      accountId: req.query.accountId as string | undefined,
      search: req.query.search as string | undefined,
      clientProjectIds,
    })

    const data = projects.map((project: (typeof projects)[number]) => {
      const { deliverables, ...rest } = project
      const deliverableProgress = {
        total: deliverables.length,
        completed: deliverables.filter((m: { status: string }) => m.status === 'COMPLETED').length,
      }
      return projectsService.stripFieldsByRole({ ...rest, deliverableProgress }, req.user!.role)
    })

    res.json({
      data: await withSignedAvatars(data),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch projects' } })
  }
})

projectRouter.post(
  '/quick-create',
  requireRole('OWNER', ...BD_ROLES),
  validate(quickCreateProjectSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const project = await projectsService.quickCreateProject(
        req.body.name,
        req.body.accountId,
        req.user!.userId,
      )
      if (!project) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Account not found' } })
        return
      }
      logActivity({
        userId: req.user!.userId,
        action: 'CREATED',
        entityType: 'PROJECT',
        entityId: project.id,
        description: `Created project "${project.name}"`,
      })
      res.status(201).json({ data: { project } })
    } catch (err) {
      logger.error(err)
      res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to create project' } })
    }
  },
)

projectRouter.get(
  '/:id',
  clientGate({ allow: 'both' }),
  async (req: AuthRequest, res: Response) => {
    try {
      const clientProjectIds = (req as ClientGateRequest).clientProjectIds
      const project = await projectsService.getProjectById(
        req.params.id as string,
        req.user!.userId,
        req.user!.role,
        clientProjectIds,
      )
      if (!project) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found' } })
        return
      }
      const visible = projectsService.stripFieldsByRole(project, req.user!.role)
      res.json({
        data: await withSignedAvatars(
          await withPhotoAccess(visible, req.user!.userId, req.user!.role),
        ),
      })
    } catch (err) {
      logger.error(err)
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch project' } })
    }
  },
)
projectRouter.post(
  '/',
  requireRole('OWNER', ...BD_ROLES),
  validate(createProjectSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const project = await projectsService.createProject(
        req.body,
        req.user!.userId,
        req.user!.role,
      )
      logActivity({
        userId: req.user!.userId,
        action: 'CREATED',
        entityType: 'PROJECT',
        entityId: project.id,
        description: `Created project "${project.name}"`,
      })
      res.status(201).json({
        data: await withSignedAvatars(projectsService.stripFieldsByRole(project, req.user!.role)),
      })
    } catch (err) {
      logger.error(err)
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to create project' } })
    }
  },
)

projectRouter.put(
  '/:id',
  requireRole('OWNER', ...BD_ROLES),
  validate(updateProjectSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const id = req.params.id as string
      const existing = await projectsService.findProjectForUpdate(
        id,
        req.user!.userId,
        req.user!.role,
      )
      if (!existing) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found' } })
        return
      }
      const project = await projectsService.updateProject(
        id,
        req.body,
        req.user!.role,
        req.user!.userId,
      )
      logActivity({
        userId: req.user!.userId,
        action: 'UPDATED',
        entityType: 'PROJECT',
        entityId: id,
        description: `Updated project "${project.name}"`,
      })
      res.json({
        data: await withSignedAvatars(projectsService.stripFieldsByRole(project, req.user!.role)),
      })
    } catch (err) {
      logger.error(err)
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to update project' } })
    }
  },
)
projectRouter.delete('/:id', requireRole('OWNER'), async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string
    const existing = await projectsService.findProjectForUpdate(id, req.user!.userId, 'OWNER')
    if (!existing) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found' } })
      return
    }
    await projectsService.deleteProject(id)
    logActivity({
      userId: req.user!.userId,
      action: 'DELETED',
      entityType: 'PROJECT',
      entityId: id,
      description: `Deleted project "${existing.name}"`,
    })
    res.json({ message: 'Project deleted' })
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to delete project' } })
  }
})

projectRouter.get(
  '/:id/members',
  clientGate({ allow: 'both' }),
  async (req: AuthRequest, res: Response) => {
    try {
      const id = req.params.id as string
      const clientProjectIds = (req as ClientGateRequest).clientProjectIds
      const isClient = req.user!.role === 'CLIENT'
      if (isClient && !clientProjectIds?.includes(id)) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found' } })
        return
      }
      const project = await projectsService.getProjectById(
        id,
        req.user!.userId,
        req.user!.role,
        clientProjectIds,
      )
      if (!project) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found' } })
        return
      }
      const members = await memberService.listMembers(id, isClient)
      res.json({ data: await withSignedAvatars(members) })
    } catch (err) {
      logger.error(err)
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch members' } })
    }
  },
)

projectRouter.post(
  '/:id/members',
  validate(addProjectMemberSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const projectId = req.params.id as string
      const project = await memberService.findProjectForMemberManagement(
        projectId,
        req.user!.userId,
        req.user!.role,
      )
      if (!project) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found' } })
        return
      }
      const member = await memberService.addMember(projectId, req.body, req.user!.userId)
      logActivity({
        userId: req.user!.userId,
        action: 'ASSIGNED',
        entityType: 'PROJECT',
        entityId: projectId,
        description: `Added ${member.user.firstName} ${member.user.lastName} to project`,
      })
      res.status(201).json({ data: await withSignedAvatars(member) })
    } catch (err) {
      if (err instanceof Error && 'code' in err) {
        const code = (err as Record<string, unknown>).code
        if (code === 'P2002') {
          res.status(409).json({
            error: { code: 'CONFLICT', message: 'User is already a member of this project' },
          })
          return
        }
        if (code === 'P2003') {
          res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'User not found' } })
          return
        }
      }
      logger.error(err)
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to add member' } })
    }
  },
)

projectRouter.patch(
  '/:id/members/:memberId',
  validate(updateProjectMemberSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const projectId = req.params.id as string
      const memberId = req.params.memberId as string
      const [project, existing] = await Promise.all([
        memberService.findProjectForMemberManagement(projectId, req.user!.userId, req.user!.role),
        memberService.findMember(memberId, projectId),
      ])
      if (!project || !existing) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Member not found' } })
        return
      }
      if (existing.userId === req.user!.userId) {
        res.status(400).json({
          error: { code: 'VALIDATION_ERROR', message: 'You cannot change your own role' },
        })
        return
      }
      const member = await memberService.updateMemberRole(memberId, req.body.role)
      logActivity({
        userId: req.user!.userId,
        action: 'UPDATED',
        entityType: 'PROJECT',
        entityId: projectId,
        description: `Changed ${existing.user.firstName} ${existing.user.lastName}'s role`,
      })
      res.json({ data: await withSignedAvatars(member) })
    } catch (err) {
      logger.error(err)
      res
        .status(500)
        .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to update member' } })
    }
  },
)

projectRouter.delete('/:id/members/:memberId', async (req: AuthRequest, res: Response) => {
  try {
    const projectId = req.params.id as string
    const memberId = req.params.memberId as string
    const [project, existing] = await Promise.all([
      memberService.findProjectForMemberManagement(projectId, req.user!.userId, req.user!.role),
      memberService.findMember(memberId, projectId),
    ])
    if (!project) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found' } })
      return
    }
    if (!existing) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Member not found' } })
      return
    }
    if (existing.userId === req.user!.userId) {
      res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'You cannot remove yourself from the project' },
      })
      return
    }
    await memberService.removeMember(memberId)
    logActivity({
      userId: req.user!.userId,
      action: 'UPDATED',
      entityType: 'PROJECT',
      entityId: projectId,
      description: `Removed ${existing.user.firstName} ${existing.user.lastName} from project`,
    })
    res.json({ message: 'Member removed' })
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to remove member' } })
  }
})
