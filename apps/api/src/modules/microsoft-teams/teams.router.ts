import { Router, type RequestHandler, type Response } from 'express'
import {
  teamsDestinationSchema,
  teamsDiscoverSchema,
  teamsLinkSchema,
  teamsPageSchema,
} from '@agencyos/validation'
import { authenticate, type AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { validate } from '../../shared/middleware/validate'
import { logger } from '../../shared/lib/logger'
import { teamsConfig } from './teams-config'
import { beginTeamsAuthorization, completeTeamsAuthorization } from './teams-oauth'
import { TeamsError, requireStaff } from './teams-policy'
import * as teams from './teams.service'
import { syncTeamsChat } from './teams-sync'

const cookieName = 'teams-oauth-browser'
const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: !!teamsConfig()?.callback.startsWith('https:'),
  path: '/api/v1/microsoft-teams/callback',
})
export const microsoftTeamsRouter = Router()
microsoftTeamsRouter.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store')
  next()
})
microsoftTeamsRouter.get('/callback', async (req, res) => {
  const frontend = teamsConfig()?.frontend ?? process.env.FRONTEND_URL
  if (!frontend) {
    res.status(503).send('Teams integration is not configured')
    return
  }
  res.clearCookie(cookieName, cookieOptions())
  try {
    if (typeof req.query.code !== 'string' || typeof req.query.state !== 'string')
      throw new TeamsError('Microsoft authorization was cancelled')
    res.redirect(
      await completeTeamsAuthorization(req.query.state, req.query.code, req.cookies?.[cookieName]),
    )
  } catch {
    logger.warn('Teams authorization failed')
    res.redirect(`${frontend}/settings?teams=failed`)
  }
})
microsoftTeamsRouter.use(authenticate, clientGate({ allow: 'team-only' }))
const user = (req: AuthRequest) => req.user!
const action =
  (handler: (req: AuthRequest, res: Response) => Promise<unknown>): RequestHandler =>
  async (req, res) => {
    try {
      requireStaff(user(req as AuthRequest))
      res.json({ data: await handler(req as AuthRequest, res) })
    } catch (error) {
      const known = error instanceof TeamsError
      if (!known) logger.error('Teams request failed')
      res.status(known ? error.status : 500).json({
        error: {
          code: 'TEAMS_ERROR',
          message: known ? error.message : 'Could not complete the Teams request',
        },
      })
    }
  }
microsoftTeamsRouter.get(
  '/connection',
  action((req) => teams.teamsStatus(user(req))),
)
microsoftTeamsRouter.post(
  '/authorize',
  action(async (req, res) => {
    const result = await beginTeamsAuthorization(user(req).userId)
    res.cookie(cookieName, new URL(result.authorizationUrl).searchParams.get('state'), {
      ...cookieOptions(),
      maxAge: 600000,
    })
    return result
  }),
)
microsoftTeamsRouter.delete(
  '/connection',
  action(async (req) => {
    await teams.disconnectTeams(user(req))
    return { disconnected: true }
  }),
)
microsoftTeamsRouter.get(
  '/discover',
  validate(teamsDiscoverSchema, 'query'),
  action((req) => teams.discoverTeamsChats(user(req), req.query.cursor as string | undefined)),
)
microsoftTeamsRouter.get(
  '/chats',
  validate(teamsDestinationSchema, 'query'),
  action((req) => teams.listTeamsChats(user(req), req.query)),
)
microsoftTeamsRouter.post(
  '/chats',
  validate(teamsLinkSchema),
  action(async (req) => {
    const result = await teams.linkTeamsChat(user(req), req.body)
    void syncTeamsChat(result.id).catch(() => logger.error('Teams initial sync failed'))
    return result
  }),
)
microsoftTeamsRouter.get(
  '/chats/:id/messages',
  validate(teamsPageSchema, 'query'),
  action((req) =>
    teams.getTeamsMessages(user(req), req.params.id as string, Number(req.query.page)),
  ),
)
microsoftTeamsRouter.post(
  '/chats/:id/sync',
  action(async (req) => {
    const id = req.params.id as string
    await teams.requireTeamsChat(user(req), id)
    void syncTeamsChat(id).catch(() => logger.error('Teams manual sync failed'))
    return { started: true }
  }),
)
microsoftTeamsRouter.delete(
  '/chats/:id/source',
  action(async (req) => {
    await teams.removeTeamsSource(user(req), req.params.id as string)
    return { stopped: true }
  }),
)
microsoftTeamsRouter.delete(
  '/chats/:id',
  action(async (req) => {
    await teams.unlinkTeamsChat(user(req), req.params.id as string)
    return { removed: true }
  }),
)
