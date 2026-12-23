import { Router, Response } from 'express'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { requireRole } from '../../shared/middleware/roles'
import { validate } from '../../shared/middleware/validate'
import { createTeamSchema, updateTeamSchema } from '@agencyos/validation'
import { logger } from '../../shared/lib/logger'
import { withSignedAvatars } from '../../shared/middleware/sign-avatars'
import * as teamsService from './teams.service'
import { InvalidTeamUsersError, TeamNotFoundError } from './teams.service'

export const teamsRouter = Router()

teamsRouter.use(authenticate)
teamsRouter.use(clientGate({ allow: 'team-only' }))

teamsRouter.get('/', async (_req: AuthRequest, res: Response) => {
  try {
    const teams = await teamsService.listTeams()
    res.json({ data: await withSignedAvatars(teams) })
  } catch (err) {
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch teams' } })
  }
})

teamsRouter.post(
  '/',
  requireRole('OWNER'),
  validate(createTeamSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const team = await teamsService.createTeam({
        name: req.body.name,
        teamLeadId: req.body.teamLeadId,
        memberIds: req.body.memberIds ?? [],
        createdById: req.user!.userId,
      })
      res.status(201).json({ data: await withSignedAvatars(team) })
    } catch (err) {
      if (err instanceof InvalidTeamUsersError) {
        res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: err.message } })
        return
      }
      logger.error(err)
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to create team' } })
    }
  },
)

teamsRouter.put(
  '/:id',
  requireRole('OWNER'),
  validate(updateTeamSchema),
  async (req: AuthRequest, res: Response) => {
    try {
      const team = await teamsService.updateTeam(req.params.id as string, req.body)
      res.json({ data: await withSignedAvatars(team) })
    } catch (err) {
      if (err instanceof TeamNotFoundError) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Team not found' } })
        return
      }
      if (err instanceof InvalidTeamUsersError) {
        res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: err.message } })
        return
      }
      logger.error(err)
      res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to update team' } })
    }
  },
)

teamsRouter.delete('/:id', requireRole('OWNER'), async (req: AuthRequest, res: Response) => {
  try {
    await teamsService.softDeleteTeam(req.params.id as string)
    res.json({ data: { message: 'Team deleted' } })
  } catch (err) {
    if (err instanceof TeamNotFoundError) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Team not found' } })
      return
    }
    logger.error(err)
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to delete team' } })
  }
})
