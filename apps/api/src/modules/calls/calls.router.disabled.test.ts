import express from 'express'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  getCallVideoBackgroundPreference: vi.fn(),
  getIncomingHuddles: vi.fn(),
  joinOrStartHuddle: vi.fn(),
  saveCallVideoBackgroundPreference: vi.fn(),
}))

vi.mock('../../shared/middleware/auth', () => ({
  authenticate: (
    req: express.Request & { user?: { userId: string; role: string } },
    _res: express.Response,
    next: express.NextFunction,
  ) => {
    req.user = { userId: 'user-1', role: 'OWNER' }
    next()
  },
}))

vi.mock('../../shared/middleware/client-gate', () => ({
  clientGate: () => (_req: express.Request, _res: express.Response, next: express.NextFunction) =>
    next(),
}))

vi.mock('../../shared/middleware/validate', () => ({
  validate: () => (_req: express.Request, _res: express.Response, next: express.NextFunction) =>
    next(),
}))

vi.mock('./calls.livekit-client', () => ({
  isCallsEnabled: false,
}))

vi.mock('./calls.service', () => ({
  CallsAuthError: class CallsAuthError extends Error {},
  CallsNotFoundError: class CallsNotFoundError extends Error {},
  joinOrStartHuddle: (...args: unknown[]) => mocks.joinOrStartHuddle(...args),
  refreshHuddleToken: vi.fn(),
}))

vi.mock('./calls.incoming.service', () => ({
  getIncomingHuddles: (...args: unknown[]) => mocks.getIncomingHuddles(...args),
  declineHuddle: vi.fn(),
  getHuddleRecipients: vi.fn(),
}))

vi.mock('./calls.moderation.service', () => ({
  forceMuteParticipant: vi.fn(),
  removeFromCall: vi.fn(),
  endHuddleForEveryone: vi.fn(),
}))

vi.mock('./calls.recording.service', () => ({
  startRecording: vi.fn(),
  stopRecording: vi.fn(),
}))

vi.mock('./calls.recording-finalize.service', () => ({
  getPlaybackUrl: vi.fn(),
}))

vi.mock('./calls.leave.service', () => ({
  leaveHuddle: vi.fn(),
}))

vi.mock('./calls.joined.service', () => ({
  confirmHuddleJoined: vi.fn(),
}))

vi.mock('./calls.webhooks', () => ({
  handleLivekitWebhook: vi.fn(),
}))

vi.mock('./calls.preferences.service', () => ({
  getCallVideoBackgroundPreference: (...args: unknown[]) =>
    mocks.getCallVideoBackgroundPreference(...args),
  saveCallVideoBackgroundPreference: (...args: unknown[]) =>
    mocks.saveCallVideoBackgroundPreference(...args),
}))

vi.mock('../../shared/lib/prisma', () => ({
  prisma: { huddle: { findUnique: vi.fn() } },
}))

vi.mock('../../shared/lib/logger', () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
}))

interface CapturedResponse {
  status: number
  body: unknown
}

interface Routable {
  handle(req: express.Request, res: express.Response, next: (err?: unknown) => void): void
}

async function request(
  router: Routable,
  method: string,
  url: string,
  body?: unknown,
): Promise<CapturedResponse> {
  return new Promise((resolve, reject) => {
    const captured: CapturedResponse = { status: 200, body: undefined }
    const req = {
      method,
      url,
      originalUrl: url,
      baseUrl: '',
      headers: { 'content-type': 'application/json' },
      body,
    } as express.Request
    const res = {
      status(code: number) {
        captured.status = code
        return res
      },
      json(payload: unknown) {
        captured.body = payload
        resolve(captured)
        return res
      },
      setHeader() {
        return res
      },
      getHeader() {
        return undefined
      },
      end(payload?: unknown) {
        captured.body = payload
        resolve(captured)
        return res
      },
    } as unknown as express.Response

    router.handle(req, res, (err?: unknown) => {
      if (err) reject(err)
      else resolve(captured)
    })
  })
}

describe('calls router when native calls are disabled', () => {
  let router: Routable

  beforeEach(async () => {
    vi.resetModules()
    vi.clearAllMocks()
    mocks.getIncomingHuddles.mockResolvedValue([])
    const { callsRouter } = await import('./calls.router')
    router = callsRouter as unknown as Routable
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('keeps incoming-call polling available', async () => {
    const res = await request(router, 'GET', '/incoming')

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ huddles: [] })
    expect(mocks.getIncomingHuddles).toHaveBeenCalledWith('user-1')
  })

  it('returns a clear disabled response for joining a huddle', async () => {
    const res = await request(router, 'POST', '/join', { conversationId: 'conversation-1' })

    expect(res.status).toBe(503)
    expect(res.body).toEqual({
      error: { code: 'CALLS_DISABLED', message: 'Native calls are unavailable' },
    })
    expect(mocks.joinOrStartHuddle).not.toHaveBeenCalled()
  })

  it('keeps video background preferences available', async () => {
    mocks.getCallVideoBackgroundPreference.mockResolvedValue({ version: 1, mode: 'none' })

    const res = await request(router, 'GET', '/preferences/video-background')

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ preference: { version: 1, mode: 'none' } })
    expect(mocks.joinOrStartHuddle).not.toHaveBeenCalled()
  })
})
