import { beforeEach, describe, expect, it, vi } from 'vitest'

const prisma = vi.hoisted(() => ({
  meeting: { findFirst: vi.fn() },
}))

vi.mock('../../../shared/lib/prisma', () => ({ prisma }))
vi.mock('../mcp.audit', () => ({ writeAuditLog: vi.fn() }))

import { getMeetingTranscriptTool } from './get-meeting-transcript'

const meetingId = '11111111-1111-4111-8111-111111111111'
const builderContext = {
  patId: 'pat-1',
  userId: 'builder-1',
  role: 'BUILDER',
  scopes: ['bd:read'],
}

beforeEach(() => {
  vi.clearAllMocks()
  prisma.meeting.findFirst.mockResolvedValue({
    id: meetingId,
    transcript: 'First paragraph\n\nSecond paragraph',
    projectId: 'project-1',
  })
})

describe('get_meeting_transcript', () => {
  it('treats zero as an alias for the first one-based chunk', async () => {
    const result = await getMeetingTranscriptTool.run({ meetingId, chunk: 0 }, builderContext)

    expect(result).toMatchObject({
      ok: true,
      data: {
        meetingId,
        chunk: 1,
        text: 'First paragraph\n\nSecond paragraph',
      },
    })
  })

  it('allows a builder through direct attendance or accessible project membership', async () => {
    await getMeetingTranscriptTool.run({ meetingId, chunk: 1 }, builderContext)

    expect(prisma.meeting.findFirst).toHaveBeenCalledWith({
      where: {
        id: meetingId,
        deletedAt: null,
        OR: [
          { attendees: { some: { userId: 'builder-1' } } },
          {
            project: {
              is: {
                deletedAt: null,
                members: { some: { userId: 'builder-1' } },
              },
            },
          },
        ],
      },
      select: {
        id: true,
        transcript: true,
        projectId: true,
      },
    })
  })
})
