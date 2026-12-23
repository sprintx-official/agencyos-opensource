import { describe, expect, it } from 'vitest'
import { getLiveHuddleIdForMessage, normalizeHuddleStartedMetadata } from './huddle-message-state'

describe('getLiveHuddleIdForMessage', () => {
  it('uses the message huddle as live when no endedAt or socket snapshot exists', () => {
    expect(
      getLiveHuddleIdForMessage({
        huddleId: 'huddle-1',
        endedAt: null,
        socketLiveHuddleId: undefined,
      }),
    ).toBe('huddle-1')
  })

  it('uses the socket huddle when it matches the message huddle', () => {
    expect(
      getLiveHuddleIdForMessage({
        huddleId: 'huddle-1',
        endedAt: null,
        socketLiveHuddleId: 'huddle-1',
      }),
    ).toBe('huddle-1')
  })

  it('does not treat ended or superseded huddle messages as live', () => {
    expect(
      getLiveHuddleIdForMessage({
        huddleId: 'huddle-1',
        endedAt: '2026-06-15T08:30:00.000Z',
        socketLiveHuddleId: undefined,
      }),
    ).toBeNull()
    expect(
      getLiveHuddleIdForMessage({
        huddleId: 'huddle-1',
        endedAt: null,
        socketLiveHuddleId: 'huddle-2',
      }),
    ).toBeNull()
  })
})

describe('normalizeHuddleStartedMetadata', () => {
  it('rejects huddle cards without a valid conversation id', () => {
    expect(normalizeHuddleStartedMetadata({ huddleId: 'huddle-1' })).toBeNull()
    expect(normalizeHuddleStartedMetadata({ huddleId: 'huddle-1', conversationId: '' })).toBeNull()
  })

  it('normalizes optional huddle card fields from persisted metadata', () => {
    expect(
      normalizeHuddleStartedMetadata({
        huddleId: 'huddle-1',
        conversationId: 'conversation-1',
        endedAt: null,
        durationSeconds: 'bad-duration',
        participantCount: 2,
        participants: [
          { id: 'user-1', name: 'Harper', avatarUrl: null },
          { id: '', name: 'Invalid' },
          { id: 'user-2', name: 123 },
        ],
        recording: { status: 'READY', meetingId: 'meeting-1' },
        meetingCard: { meetingId: 'meeting-1', durationSeconds: 61 },
      }),
    ).toEqual({
      huddleId: 'huddle-1',
      conversationId: 'conversation-1',
      endedAt: null,
      startedAt: null,
      durationSeconds: null,
      participantCount: 2,
      participants: [{ id: 'user-1', name: 'Harper', avatarUrl: null }],
      meetingId: null,
      recording: { status: 'READY', meetingId: 'meeting-1' },
      meetingCard: { meetingId: 'meeting-1', durationSeconds: 61 },
    })
  })

  it('rounds persisted duration metadata to whole seconds', () => {
    expect(
      normalizeHuddleStartedMetadata({
        huddleId: 'huddle-1',
        conversationId: 'conversation-1',
        durationSeconds: 61.6,
        meetingCard: { meetingId: 'meeting-1', durationSeconds: 5.2 },
      }),
    ).toMatchObject({
      durationSeconds: 62,
      meetingCard: { meetingId: 'meeting-1', durationSeconds: 5 },
    })
  })

  it('rejects fractional persisted participant counts', () => {
    expect(
      normalizeHuddleStartedMetadata({
        huddleId: 'huddle-1',
        conversationId: 'conversation-1',
        participantCount: 2.5,
      }),
    ).toMatchObject({
      participantCount: null,
    })
  })

  it('normalizes blank optional meeting ids to null so fallbacks can be used', () => {
    expect(
      normalizeHuddleStartedMetadata({
        huddleId: 'huddle-1',
        conversationId: 'conversation-1',
        meetingId: ' ',
        recording: { status: 'READY', meetingId: 'meeting-1' },
        meetingCard: { meetingId: '', durationSeconds: 12 },
      }),
    ).toMatchObject({
      meetingId: null,
      recording: { status: 'READY', meetingId: 'meeting-1' },
      meetingCard: { meetingId: null, durationSeconds: 12 },
    })
  })

  it('trims whitespace around persisted meeting ids', () => {
    expect(
      normalizeHuddleStartedMetadata({
        huddleId: 'huddle-1',
        conversationId: 'conversation-1',
        meetingId: ' meeting-root ',
        recording: { status: 'READY', meetingId: ' meeting-recording ' },
        meetingCard: { meetingId: ' meeting-card ', durationSeconds: 12 },
      }),
    ).toMatchObject({
      meetingId: 'meeting-root',
      recording: { status: 'READY', meetingId: 'meeting-recording' },
      meetingCard: { meetingId: 'meeting-card', durationSeconds: 12 },
    })
  })

  it('normalizes blank ended timestamps so live huddle cards stay joinable', () => {
    const meta = normalizeHuddleStartedMetadata({
      huddleId: 'huddle-1',
      conversationId: 'conversation-1',
      endedAt: ' ',
      startedAt: ' 2026-06-15T08:00:00.000Z ',
    })

    expect(meta).toMatchObject({
      endedAt: null,
      startedAt: '2026-06-15T08:00:00.000Z',
    })
    expect(
      getLiveHuddleIdForMessage({
        huddleId: meta!.huddleId,
        endedAt: meta!.endedAt,
        socketLiveHuddleId: 'huddle-1',
      }),
    ).toBe('huddle-1')
  })

  it('rejects invalid ended timestamps so live huddle cards stay joinable', () => {
    const meta = normalizeHuddleStartedMetadata({
      huddleId: 'huddle-1',
      conversationId: 'conversation-1',
      endedAt: 'not-a-date',
      startedAt: 'also-not-a-date',
    })

    expect(meta).toMatchObject({
      endedAt: null,
      startedAt: null,
    })
    expect(
      getLiveHuddleIdForMessage({
        huddleId: meta!.huddleId,
        endedAt: meta!.endedAt,
        socketLiveHuddleId: 'huddle-1',
      }),
    ).toBe('huddle-1')
  })

  it('trims required huddle and conversation ids before live matching', () => {
    const meta = normalizeHuddleStartedMetadata({
      huddleId: ' huddle-1 ',
      conversationId: ' conversation-1 ',
    })

    expect(meta).toMatchObject({
      huddleId: 'huddle-1',
      conversationId: 'conversation-1',
    })
    expect(
      getLiveHuddleIdForMessage({
        huddleId: meta!.huddleId,
        endedAt: meta!.endedAt,
        socketLiveHuddleId: 'huddle-1',
      }),
    ).toBe('huddle-1')
  })
})
