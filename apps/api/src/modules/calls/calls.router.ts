import express, { NextFunction, Router, Response } from 'express'
import { authenticate, AuthRequest } from '../../shared/middleware/auth'
import { clientGate } from '../../shared/middleware/client-gate'
import { validate } from '../../shared/middleware/validate'
import { joinOrStartHuddle, refreshHuddleToken } from './calls.service'
import {
  forceMuteParticipant,
  removeFromCall,
  endHuddleForEveryone,
} from './calls.moderation.service'
import { getIncomingHuddles, declineHuddle, getHuddleRecipients } from './calls.incoming.service'
import { listGroupHuddleMembers, ringGroupHuddleMember } from './calls.group-ring.service'
import { startRecording, stopRecording } from './calls.recording.service'
import { getPlaybackUrl } from './calls.recording-finalize.service'
import { leaveHuddle } from './calls.leave.service'
import { confirmHuddleJoined } from './calls.joined.service'
import {
  joinHuddleSchema,
  huddleParamSchema,
  participantActionSchema,
  ringMemberSchema,
} from './calls.schema'
import { handleLivekitWebhook } from './calls.webhooks'
import { assertHuddleReadAccess } from './calls.access'
import { isCallsEnabled } from './calls.livekit-client'
import { callsPreferencesRouter } from './calls.preferences.router'
import { handleHuddleError } from './calls.errors'

export const callsRouter = Router()

function sendCallsDisabled(res: Response): void {
  res
    .status(503)
    .json({ error: { code: 'CALLS_DISABLED', message: 'Native calls are unavailable' } })
}

function requireNativeCalls(_req: AuthRequest, res: Response, next: NextFunction): void {
  if (isCallsEnabled) {
    next()
    return
  }
  sendCallsDisabled(res)
}

callsRouter.post(
  '/webhooks/livekit',
  express.raw({ type: '*/*', limit: '256kb' }),
  (req, res, next) => {
    if (!isCallsEnabled) {
      sendCallsDisabled(res)
      return
    }
    void handleLivekitWebhook(req, res).catch(next)
  },
)

callsRouter.use(authenticate)
callsRouter.use(clientGate({ allow: 'team-only' }))

callsRouter.get('/incoming', async (req: AuthRequest, res: Response) => {
  try {
    const huddles = await getIncomingHuddles(req.user!.userId)
    res.json({ huddles })
  } catch (err) {
    handleHuddleError(
      err,
      res,
      'failed to list incoming huddles',
      'Failed to list incoming huddles',
    )
  }
})

callsRouter.post(
  '/:huddleId/decline',
  validate(huddleParamSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      await declineHuddle({ huddleId: req.params.huddleId as string, userId: req.user!.userId })
      res.json({ ok: true })
    } catch (err) {
      handleHuddleError(err, res, 'failed to decline huddle', 'Failed to decline huddle')
    }
  },
)

async function requireHuddleRead(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    await assertHuddleReadAccess(req.params.huddleId as string, req.user!)
    next()
  } catch (err) {
    handleHuddleError(err, res, 'failed to check huddle access', 'Failed to check huddle access')
  }
}

callsRouter.get(
  '/:huddleId/recipients',
  validate(huddleParamSchema, 'params'),
  requireHuddleRead,
  async (req: AuthRequest, res: Response) => {
    try {
      const recipients = await getHuddleRecipients(req.params.huddleId as string)
      res.json({ recipients })
    } catch (err) {
      handleHuddleError(err, res, 'failed to list huddle recipients', 'Failed to list recipients')
    }
  },
)

callsRouter.get(
  '/:huddleId/members',
  validate(huddleParamSchema, 'params'),
  requireHuddleRead,
  async (req: AuthRequest, res: Response) => {
    try {
      const members = await listGroupHuddleMembers(req.params.huddleId as string)
      if (!members) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Group huddle not found' } })
        return
      }
      res.json({ members })
    } catch (err) {
      handleHuddleError(err, res, 'failed to list huddle members', 'Failed to list members')
    }
  },
)

callsRouter.post(
  '/:huddleId/ring',
  validate(huddleParamSchema, 'params'),
  validate(ringMemberSchema),
  requireHuddleRead,
  async (req: AuthRequest, res: Response) => {
    try {
      const rung = await ringGroupHuddleMember(req.params.huddleId as string, req.body.userId)
      if (!rung) {
        res
          .status(409)
          .json({ error: { code: 'NOT_ELIGIBLE', message: 'This member cannot be rung' } })
        return
      }
      res.json({ ok: true })
    } catch (err) {
      handleHuddleError(err, res, 'failed to ring huddle member', 'Failed to ring member')
    }
  },
)

callsRouter.use('/preferences', callsPreferencesRouter)

callsRouter.use(requireNativeCalls)

callsRouter.post('/join', validate(joinHuddleSchema), async (req: AuthRequest, res: Response) => {
  try {
    const result = await joinOrStartHuddle({
      userId: req.user!.userId,
      role: req.user!.role,
      conversationId: req.body.conversationId,
      huddleId: req.body.huddleId,
      kind: req.body.kind,
    })
    res.json({
      huddle: result.huddle,
      token: result.token,
      livekitUrl: result.livekitUrl,
      recording: result.recording,
    })
  } catch (err) {
    handleHuddleError(err, res, 'failed to join huddle', 'Failed to join huddle')
  }
})

callsRouter.post(
  '/:huddleId/joined',
  validate(huddleParamSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      const result = await confirmHuddleJoined({
        huddleId: req.params.huddleId as string,
        userId: req.user!.userId,
        role: req.user!.role,
      })
      res.json({ ok: true, opened: result.opened })
    } catch (err) {
      handleHuddleError(err, res, 'failed to confirm huddle join', 'Failed to confirm huddle join')
    }
  },
)

callsRouter.post(
  '/:huddleId/token',
  validate(huddleParamSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { token, livekitUrl, callKind, recording } = await refreshHuddleToken({
        userId: req.user!.userId,
        role: req.user!.role,
        huddleId: req.params.huddleId as string,
      })
      res.json({ token, livekitUrl, callKind, recording })
    } catch (err) {
      handleHuddleError(err, res, 'failed to refresh huddle token', 'Failed to refresh token')
    }
  },
)

callsRouter.post(
  '/:huddleId/leave',
  validate(huddleParamSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      await leaveHuddle({
        huddleId: req.params.huddleId as string,
        userId: req.user!.userId,
        role: req.user!.role,
      })
      res.json({ ok: true })
    } catch (err) {
      handleHuddleError(err, res, 'failed to leave huddle', 'Failed to leave huddle')
    }
  },
)

callsRouter.post(
  '/:huddleId/end',
  validate(huddleParamSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      await endHuddleForEveryone({
        huddleId: req.params.huddleId as string,
        callerUserId: req.user!.userId,
        callerRole: req.user!.role,
      })
      res.json({ ok: true })
    } catch (err) {
      handleHuddleError(err, res, 'failed to end huddle for everyone', 'Failed to end huddle')
    }
  },
)

callsRouter.post(
  '/:huddleId/recording',
  validate(huddleParamSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      const result = await startRecording({
        huddleId: req.params.huddleId as string,
        userId: req.user!.userId,
        role: req.user!.role,
      })
      res.json(result)
    } catch (err) {
      handleHuddleError(err, res, 'failed to start recording', 'Failed to start recording')
    }
  },
)

callsRouter.post(
  '/:huddleId/recording/stop',
  validate(huddleParamSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      await stopRecording({
        huddleId: req.params.huddleId as string,
        userId: req.user!.userId,
        role: req.user!.role,
      })
      res.json({ ok: true })
    } catch (err) {
      handleHuddleError(err, res, 'failed to stop recording', 'Failed to stop recording')
    }
  },
)

callsRouter.get(
  '/:huddleId/recording/playback',
  validate(huddleParamSchema, 'params'),
  requireHuddleRead,
  async (req: AuthRequest, res: Response) => {
    try {
      const url = await getPlaybackUrl(req.params.huddleId as string)
      if (!url) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Recording not available' } })
        return
      }
      res.json({ url })
    } catch (err) {
      handleHuddleError(err, res, 'failed to get playback url', 'Failed to get playback URL')
    }
  },
)

callsRouter.post(
  '/:huddleId/participants/:userId/mute',
  validate(participantActionSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      const muted = await forceMuteParticipant({
        huddleId: req.params.huddleId as string,
        callerUserId: req.user!.userId,
        callerRole: req.user!.role,
        targetUserId: req.params.userId as string,
      })
      res.json({ ok: true, muted })
    } catch (err) {
      handleHuddleError(err, res, 'failed to force-mute participant', 'Failed to mute participant')
    }
  },
)

callsRouter.post(
  '/:huddleId/participants/:userId/remove',
  validate(participantActionSchema, 'params'),
  async (req: AuthRequest, res: Response) => {
    try {
      await removeFromCall({
        huddleId: req.params.huddleId as string,
        callerUserId: req.user!.userId,
        callerRole: req.user!.role,
        targetUserId: req.params.userId as string,
      })
      res.json({ ok: true })
    } catch (err) {
      handleHuddleError(
        err,
        res,
        'failed to remove participant from call',
        'Failed to remove participant',
      )
    }
  },
)
