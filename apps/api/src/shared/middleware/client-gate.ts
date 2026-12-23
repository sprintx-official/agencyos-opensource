import { NextFunction, Response } from 'express'
import { prisma } from '../lib/prisma'
import { logger } from '../lib/logger'
import type { AuthRequest } from './auth'

export type ClientGateMode = { allow: 'team-only' } | { allow: 'client' } | { allow: 'both' }

export interface ClientGateRequest extends AuthRequest {
  clientProjectIds?: readonly string[]
}

export async function loadClientProjectIds(userId: string): Promise<string[]> {
  const rows = await prisma.projectMember.findMany({
    where: { userId, role: 'CLIENT' },
    select: { projectId: true },
  })
  return rows.map((r: { projectId: string }) => r.projectId)
}

export function clientGate(mode: ClientGateMode) {
  return async (req: ClientGateRequest, res: Response, next: NextFunction): Promise<void> => {
    const role = req.user?.role
    const isClient = role === 'CLIENT'

    if (mode.allow === 'team-only' && isClient) {
      res.status(403).json({
        error: { code: 'CLIENT_BLOCKED', message: 'This route is for team members only.' },
      })
      return
    }

    if (mode.allow === 'client' && !isClient) {
      res.status(403).json({
        error: { code: 'TEAM_BLOCKED', message: 'This route is for client portal users only.' },
      })
      return
    }

    if (isClient) {
      if (!req.user) {
        res
          .status(401)
          .json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } })
        return
      }
      if (req.clientProjectIds) {
        next()
        return
      }
      try {
        req.clientProjectIds = await loadClientProjectIds(req.user.userId)
      } catch (err) {
        logger.error({ err, userId: req.user.userId }, 'clientGate: loadClientProjectIds failed')
        res.status(503).json({
          error: {
            code: 'TEMPORARILY_UNAVAILABLE',
            message: 'Unable to verify project access. Please retry.',
          },
        })
        return
      }
    }
    next()
  }
}
