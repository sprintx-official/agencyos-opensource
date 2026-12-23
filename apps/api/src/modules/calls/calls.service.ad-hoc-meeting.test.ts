import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  mocks,
  huddleCreateMock,
  huddleFindFirstMock,
  applyDefaultMocks,
} from './calls.service.test-support'
import { joinOrStartHuddle } from './calls.service'

describe('ad-hoc huddle meeting workspace', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    applyDefaultMocks()
  })

  it('creates a persistent meeting for a new huddle', async () => {
    const startedAt = new Date('2026-06-15T12:00:00.000Z')
    huddleFindFirstMock.mockResolvedValue(null)
    mocks.txFindFirst.mockResolvedValue(null)
    mocks.txConversationFindUniqueOrThrow.mockResolvedValue({
      recordHuddlesByDefault: false,
      title: 'Design review',
      projectId: 'project-1',
      accountId: 'account-1',
    })
    huddleCreateMock.mockImplementation(async ({ data }) => ({
      ...data,
      status: 'ACTIVE',
      startedAt,
    }))

    const result = await joinOrStartHuddle({
      userId: 'user-1',
      role: 'OWNER',
      conversationId: 'conversation-1',
    })

    expect(mocks.txMeetingCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        title: 'Huddle — Design review',
        platform: 'OTHER',
        meetingType: 'HUDDLE',
        projectId: 'project-1',
        accountId: 'account-1',
        createdById: 'user-1',
      }),
    })
    expect(huddleCreateMock).toHaveBeenCalledWith({
      data: expect.objectContaining({ meetingId: 'meeting-1' }),
      include: expect.any(Object),
    })
    expect(result.huddle.meetingId).toBe('meeting-1')
  })
})
