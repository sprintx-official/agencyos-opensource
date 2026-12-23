import { beforeEach, describe, expect, it, vi } from 'vitest'

const dispatch = vi.hoisted(() => vi.fn())
const huddle = vi.hoisted(() => vi.fn())
vi.mock('../notifications/notification-dispatcher', () => ({ dispatch }))
vi.mock('../../shared/socket/index', () => ({ getIO: () => ({}) }))
vi.mock('../../shared/lib/logger', () => ({ logger: { warn: vi.fn(), info: vi.fn() } }))
vi.mock('../../shared/lib/prisma', () => ({ prisma: { huddle: { findUnique: huddle } } }))
import { notifyMissedCall } from './calls.missed-notify'

beforeEach(() => {
  dispatch.mockReset()
  huddle.mockResolvedValue({
    id: 'h1',
    conversationId: 'c1',
    callKind: 'VIDEO',
    startedBy: { firstName: 'Sara', lastName: 'K' },
    conversation: { projectId: null, type: 'DIRECT' },
  })
})

describe('notifyMissedCall', () => {
  it('dispatches CALL_MISSED to the users with a per-huddle dedup key', async () => {
    await notifyMissedCall('h1', ['u1', 'u2'])
    expect(dispatch).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        recipientIds: ['u1', 'u2'],
        type: 'CALL_MISSED',
        persist: true,
        dedup: { entityType: 'CONVERSATION', entityId: 'h1' },
        payload: expect.objectContaining({
          title: 'Sara K',
          body: 'Missed video call',
          tag: 'call:h1',
          conversationId: 'c1',
          conversationType: 'DIRECT',
          huddleId: 'h1',
        }),
      }),
    )
  })

  it('says voice for audio calls', async () => {
    huddle.mockResolvedValue({
      id: 'h1',
      conversationId: 'c1',
      callKind: 'AUDIO',
      startedBy: { firstName: 'Sara', lastName: 'K' },
      conversation: { projectId: null, type: 'DIRECT' },
    })
    await notifyMissedCall('h1', ['u1'])
    expect(dispatch.mock.calls[0][1].payload.body).toBe('Missed voice call')
  })

  it('does nothing for an empty list', async () => {
    await notifyMissedCall('h1', [])
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('falls back to AgencyOS when the caller has no name', async () => {
    huddle.mockResolvedValue({
      id: 'h1',
      conversationId: 'c1',
      callKind: 'AUDIO',
      startedBy: { firstName: '', lastName: '' },
      conversation: { projectId: null, type: 'DIRECT' },
    })
    await notifyMissedCall('h1', ['u1'])
    expect(dispatch.mock.calls[0][1].payload.title).toBe('AgencyOS')
  })
})
