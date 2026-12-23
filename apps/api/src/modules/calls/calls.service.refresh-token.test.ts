import { beforeEach, describe, expect, it, vi } from 'vitest'
import { applyDefaultMocks } from './calls.service.test-support'
import { prisma } from '../../shared/lib/prisma'
import { mintAccessToken } from './calls.livekit-client'
import { refreshHuddleToken } from './calls.service'

describe('calls service lifecycle reliability - refreshHuddleToken', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    applyDefaultMocks()
  })

  it('blocks a removed participant from refreshing a huddle token', async () => {
    const startedAt = new Date('2026-06-15T12:00:00.000Z')
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      startedById: 'host-1',
      livekitRoom: 'room-1',
      status: 'ACTIVE',
      startedAt,
    })
    vi.mocked(prisma.huddleRecipient.findUnique).mockResolvedValue({
      id: 'recipient-1',
      huddleId: 'huddle-1',
      userId: 'user-1',
      status: 'REMOVED',
      createdAt: startedAt,
      updatedAt: startedAt,
    })

    await expect(
      refreshHuddleToken({
        userId: 'user-1',
        role: 'OWNER',
        huddleId: 'huddle-1',
      }),
    ).rejects.toThrow('You were removed from this huddle')

    expect(mintAccessToken).not.toHaveBeenCalled()
  })

  it('returns recording state when refreshing a token during reconnect', async () => {
    const startedAt = new Date('2026-06-15T12:00:00.000Z')
    vi.mocked(prisma.huddle.findUnique).mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      startedById: 'host-1',
      livekitRoom: 'room-1',
      status: 'ACTIVE',
      startedAt,
      meetingId: 'meeting-1',
      recordingEgressId: 'egress-1',
      callKind: 'VIDEO',
    })

    const result = await refreshHuddleToken({
      userId: 'user-1',
      role: 'OWNER',
      huddleId: 'huddle-1',
    })

    expect(result.recording).toEqual({
      status: 'recording',
      meetingId: 'meeting-1',
      startedById: 'host-1',
      meetingOwnerId: null,
      stoppable: true,
      startedAt: null,
    })
    expect(result.callKind).toBe('video')
  })
})
