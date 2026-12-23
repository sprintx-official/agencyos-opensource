import { describe, expect, it, vi, beforeEach } from 'vitest'
import type { Request, Response } from 'express'
import { prisma } from '../../shared/lib/prisma'
import { handleLivekitWebhook } from './calls.webhooks'

const mocks = vi.hoisted(() => ({
  receive: vi.fn(),
  finalizeRecording: vi.fn(),
  startAutoRecordingForHuddle: vi.fn(),
  openHuddleSession: vi.fn(),
  closeHuddleSession: vi.fn(),
  endHuddle: vi.fn(),
  ioTo: vi.fn(),
  emit: vi.fn(),
}))

vi.mock('./calls.livekit-client', () => ({
  getWebhookReceiver: () => ({
    receive: mocks.receive,
  }),
}))

vi.mock('./calls.recording-finalize.service', () => ({
  finalizeRecording: mocks.finalizeRecording,
}))

vi.mock('./calls.recording.service', () => ({
  startAutoRecordingForHuddle: mocks.startAutoRecordingForHuddle,
}))

vi.mock('./calls.service', () => ({
  openHuddleSession: mocks.openHuddleSession,
  closeHuddleSession: mocks.closeHuddleSession,
  endHuddle: mocks.endHuddle,
}))

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    huddle: {
      findUnique: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
    },
    huddleSession: {
      count: vi.fn(),
    },
  },
}))

vi.mock('../../shared/socket/index', () => ({
  getIO: () => ({
    to: mocks.ioTo,
  }),
}))

vi.mock('../../shared/lib/logger', () => ({
  logger: {
    debug: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
  },
}))

function makeResponse() {
  return {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  } as unknown as Response & { status: ReturnType<typeof vi.fn>; json: ReturnType<typeof vi.fn> }
}

describe('handleLivekitWebhook', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.ioTo.mockReturnValue({ emit: mocks.emit })
  })

  it('verifies LiveKit signatures with captured raw JSON bytes when express.json parsed the body', async () => {
    const rawJson = '{"event":"egress_updated","egressInfo":{"egressId":"egress-1"}}'
    mocks.receive.mockResolvedValue({
      event: 'egress_updated',
      egressInfo: { egressId: 'egress-1' },
    })

    const req = {
      body: { event: 'egress_updated' },
      rawBody: Buffer.from(rawJson),
      header: vi.fn((name: string) =>
        name.toLowerCase() === 'authorization' ? 'Bearer sig' : undefined,
      ),
    } as unknown as Request & { rawBody: Buffer }
    const res = makeResponse()

    await handleLivekitWebhook(req, res)

    expect(mocks.receive).toHaveBeenCalledWith(rawJson, 'Bearer sig')
    expect(res.json).toHaveBeenCalledWith({ ok: true })
  })

  it('returns a retryable failure when recording finalization fails', async () => {
    mocks.receive.mockResolvedValue({
      event: 'egress_ended',
      egressInfo: { egressId: 'egress-1' },
    })
    mocks.finalizeRecording.mockRejectedValue(new Error('database unavailable'))

    const req = {
      body: Buffer.from('{}'),
      header: vi.fn((name: string) =>
        name.toLowerCase() === 'authorization' ? 'Bearer sig' : undefined,
      ),
    } as unknown as Request
    const res = makeResponse()

    await handleLivekitWebhook(req, res)

    expect(res.status).toHaveBeenCalledWith(500)
    expect(res.json).toHaveBeenCalledWith({
      error: { code: 'WEBHOOK_PROCESSING_FAILED', message: 'Webhook processing failed' },
    })
  })

  it('does not broadcast a duplicate participant_joined webhook when the session was already open', async () => {
    mocks.receive.mockResolvedValue({
      event: 'participant_joined',
      room: { name: 'room-1' },
      participant: { identity: 'user-1' },
    })
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      status: 'ACTIVE',
    })
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ id: 'user-1' })
    mocks.openHuddleSession.mockResolvedValue(false)

    const req = {
      body: Buffer.from('{}'),
      header: vi.fn((name: string) =>
        name.toLowerCase() === 'authorization' ? 'Bearer sig' : undefined,
      ),
    } as unknown as Request
    const res = makeResponse()

    await handleLivekitWebhook(req, res)

    expect(mocks.openHuddleSession).toHaveBeenCalledWith({
      huddleId: 'huddle-1',
      userId: 'user-1',
    })
    expect(mocks.startAutoRecordingForHuddle).not.toHaveBeenCalled()
    expect(mocks.emit).not.toHaveBeenCalled()
    expect(res.json).toHaveBeenCalledWith({ ok: true })
  })

  it('starts auto-recording after a participant opens the session', async () => {
    mocks.receive.mockResolvedValue({
      event: 'participant_joined',
      room: { name: 'room-1' },
      participant: { identity: 'user-1' },
    })
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      status: 'ACTIVE',
    })
    vi.mocked(prisma.user.findUnique).mockResolvedValue({ id: 'user-1' })
    mocks.openHuddleSession.mockResolvedValue(true)
    mocks.startAutoRecordingForHuddle.mockResolvedValue(undefined)

    const req = {
      body: Buffer.from('{}'),
      header: vi.fn((name: string) =>
        name.toLowerCase() === 'authorization' ? 'Bearer sig' : undefined,
      ),
    } as unknown as Request
    const res = makeResponse()

    await handleLivekitWebhook(req, res)

    expect(mocks.startAutoRecordingForHuddle).toHaveBeenCalledWith({
      huddleId: 'huddle-1',
      userId: 'user-1',
    })
    expect(mocks.emit).toHaveBeenCalledWith('call:participant_joined', {
      huddleId: 'huddle-1',
      userId: 'user-1',
    })
    expect(res.json).toHaveBeenCalledWith({ ok: true })
  })

  it('ignores delayed participant_joined webhooks for ended huddles', async () => {
    mocks.receive.mockResolvedValue({
      event: 'participant_joined',
      room: { name: 'room-1' },
      participant: { identity: 'user-1' },
    })
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      status: 'ENDED',
    })

    const req = {
      body: Buffer.from('{}'),
      header: vi.fn((name: string) =>
        name.toLowerCase() === 'authorization' ? 'Bearer sig' : undefined,
      ),
    } as unknown as Request
    const res = makeResponse()

    await handleLivekitWebhook(req, res)

    expect(prisma.user.findUnique).not.toHaveBeenCalled()
    expect(mocks.openHuddleSession).not.toHaveBeenCalled()
    expect(mocks.emit).not.toHaveBeenCalled()
    expect(res.json).toHaveBeenCalledWith({ ok: true })
  })

  it('does not broadcast a stale participant_left webhook when no open session was closed', async () => {
    mocks.receive.mockResolvedValue({
      event: 'participant_left',
      room: { name: 'room-1' },
      participant: { identity: 'user-1' },
    })
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
    })
    mocks.closeHuddleSession.mockResolvedValue(false)

    const req = {
      body: Buffer.from('{}'),
      header: vi.fn((name: string) =>
        name.toLowerCase() === 'authorization' ? 'Bearer sig' : undefined,
      ),
    } as unknown as Request
    const res = makeResponse()

    await handleLivekitWebhook(req, res)

    expect(mocks.closeHuddleSession).toHaveBeenCalledWith({
      huddleId: 'huddle-1',
      userId: 'user-1',
    })
    expect(mocks.emit).not.toHaveBeenCalled()
    expect(res.json).toHaveBeenCalledWith({ ok: true })
  })

  it('ends the huddle when a LiveKit participant_left webhook closes the last open session', async () => {
    mocks.receive.mockResolvedValue({
      event: 'participant_left',
      room: { name: 'room-1' },
      participant: { identity: 'user-1' },
    })
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      status: 'ACTIVE',
    })
    mocks.closeHuddleSession.mockResolvedValue(true)
    vi.mocked(prisma.huddleSession.count).mockResolvedValue(0)

    const req = {
      body: Buffer.from('{}'),
      header: vi.fn((name: string) =>
        name.toLowerCase() === 'authorization' ? 'Bearer sig' : undefined,
      ),
    } as unknown as Request
    const res = makeResponse()

    await handleLivekitWebhook(req, res)

    expect(mocks.emit).toHaveBeenCalledWith('call:participant_left', {
      huddleId: 'huddle-1',
      userId: 'user-1',
    })
    expect(prisma.huddleSession.count).toHaveBeenCalledWith({
      where: { huddleId: 'huddle-1', leftAt: null },
    })
    expect(mocks.endHuddle).toHaveBeenCalledWith('huddle-1')
    expect(res.json).toHaveBeenCalledWith({ ok: true })
  })
})
