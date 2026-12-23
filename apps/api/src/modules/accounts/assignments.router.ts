import { Router, Response } from 'express'
import { AuthRequest } from '../../shared/middleware/auth'
import { validate } from '../../shared/middleware/validate'
import { assignAccountSchema } from '@agencyos/validation'
import { logger } from '../../shared/lib/logger'
import { logActivity } from '../../shared/lib/activity'
import * as accountsService from './accounts.service'
import { BuilderNotAssignableError } from './assignments.service'
import { requireAccount } from './accounts.router-helpers'

export const assignmentsRouter = Router({ mergeParams: true })

assignmentsRouter.post(
  '/',
  validate(assignAccountSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const accountId = req.params.id as string
      const { userId } = req.body
      const account = await requireAccount(req, res, accountId)
      if (!account) return
      if (account.createdById === userId) {
        res.status(400).json({
          error: { code: 'VALIDATION_ERROR', message: 'Creator is already part of the team' },
        })
        return
      }
      const assignment = await accountsService.addAssignment(accountId, userId)
      logActivity({
        userId: req.user!.userId,
        action: 'ASSIGNED',
        entityType: 'CLIENT',
        entityId: accountId,
        description: `Assigned ${assignment.user.firstName} ${assignment.user.lastName} to account`,
      })
      res.status(201).json({ data: assignment })
    } catch (err: unknown) {
      if (err instanceof BuilderNotAssignableError) {
        res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: err.message } })
        return
      }
      if (
        err instanceof Error &&
        'code' in err &&
        (err as Record<string, unknown>).code === 'P2002'
      ) {
        res.status(409).json({ error: { code: 'CONFLICT', message: 'User already assigned' } })
        return
      }
      logger.error(err)
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to assign user' } })
    }
  },
)

assignmentsRouter.delete('/:userId', async (req: AuthRequest, res: Response) => {
  try {
    const accountId = req.params.id as string
    const userId = req.params.userId as string
    if (!(await requireAccount(req, res, accountId))) return
    await accountsService.removeAssignment(accountId, userId)
    logActivity({
      userId: req.user!.userId,
      action: 'UPDATED',
      entityType: 'CLIENT',
      entityId: accountId,
      description: 'Removed a team member from account',
    })
    res.json({ message: 'Assignment removed' })
  } catch (err: unknown) {
    if (
      err instanceof Error &&
      'code' in err &&
      (err as Record<string, unknown>).code === 'P2025'
    ) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Assignment not found' } })
      return
    }
    logger.error(err)
    res
      .status(500)
      .json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to remove assignment' } })
  }
})
