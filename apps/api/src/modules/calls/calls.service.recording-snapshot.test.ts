import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  applyDefaultMocks,
  huddleFindFirstMock,
  messageFindFirstMock,
} from './calls.service.test-support'
import { joinOrStartHuddle } from './calls.service'

describe('huddle recording snapshot on join', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    applyDefaultMocks()
  })

  it('returns the active recording snapshot for a late joiner', async () => {
    const startedAt = new Date('2026-06-15T12:00:00.000Z')
    huddleFindFirstMock.mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      startedById: 'host-1',
      livekitRoom: 'room-1',
      status: 'ACTIVE',
      startedAt,
      meetingId: 'meeting-1',
      recordingEgressId: 'egress-1',
    })

    const result = await joinOrStartHuddle({
      userId: 'user-1',
      role: 'OWNER',
      conversationId: 'conversation-1',
    })

    expect(result.recording).toEqual({
      status: 'recording',
      meetingId: 'meeting-1',
      startedById: 'host-1',
      meetingOwnerId: null,
      stoppable: true,
      startedAt: null,
    })
  })

  it('marks a scheduled meeting recording as stoppable for HR, an owner, or the meeting owner', async () => {
    const startedAt = new Date('2026-06-15T12:00:00.000Z')
    huddleFindFirstMock.mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      startedById: 'host-1',
      livekitRoom: 'room-1',
      status: 'ACTIVE',
      startedAt,
      meetingId: 'meeting-1',
      recordingEgressId: 'egress-1',
      meeting: {
        recordingStorageKey: null,
        createdById: 'owner-1',
        scheduleId: 'schedule-1',
      },
    })

    const result = await joinOrStartHuddle({
      userId: 'user-1',
      role: 'OWNER',
      conversationId: 'conversation-1',
    })

    expect(result.recording).toEqual({
      status: 'recording',
      meetingId: 'meeting-1',
      startedById: 'host-1',
      meetingOwnerId: 'owner-1',
      stoppable: true,
      startedAt: null,
    })
  })

  it('carries the canonical recording start time to late joiners', async () => {
    const startedAt = new Date('2026-06-15T12:00:00.000Z')
    const recordingStartedAt = '2026-06-15T12:00:04.000Z'
    huddleFindFirstMock.mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      startedById: 'host-1',
      livekitRoom: 'room-1',
      status: 'ACTIVE',
      startedAt,
      meetingId: 'meeting-1',
      recordingEgressId: 'egress-1',
    })
    messageFindFirstMock.mockResolvedValue({
      metadata: {
        huddleId: 'huddle-1',
        recording: {
          meetingId: 'meeting-1',
          startedAt: recordingStartedAt,
          status: 'PROCESSING_LIVE',
        },
      },
    } as never)

    const result = await joinOrStartHuddle({
      userId: 'user-1',
      role: 'OWNER',
      conversationId: 'conversation-1',
    })

    expect(messageFindFirstMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          conversationId: 'conversation-1',
          messageType: 'HUDDLE_STARTED',
          metadata: { path: ['huddleId'], equals: 'huddle-1' },
        }),
      }),
    )
    expect(result.recording).toMatchObject({ startedAt: recordingStartedAt })
  })

  it('returns ready state when a recording is finalized', async () => {
    const startedAt = new Date('2026-06-15T12:00:00.000Z')
    huddleFindFirstMock.mockResolvedValue({
      id: 'huddle-1',
      conversationId: 'conversation-1',
      startedById: 'host-1',
      livekitRoom: 'room-1',
      status: 'ACTIVE',
      startedAt,
      meetingId: 'meeting-1',
      recordingEgressId: null,
      meeting: { recordingStorageKey: 'recordings/meeting-1.mp4' },
    })

    const result = await joinOrStartHuddle({
      userId: 'user-1',
      role: 'OWNER',
      conversationId: 'conversation-1',
    })

    expect(result.recording).toEqual({ status: 'ready', meetingId: 'meeting-1' })
  })
})
