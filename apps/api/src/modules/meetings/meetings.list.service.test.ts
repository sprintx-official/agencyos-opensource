import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { listMeetings } from './meetings-list.service'

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    meeting: {
      findMany: vi.fn(),
      count: vi.fn(),
    },
  },
}))

vi.mock('../teams/teams.service', () => ({
  getTeamMemberIds: vi.fn(),
}))

describe('listMeetings', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('filters list results to scheduled meetings when requested', async () => {
    vi.mocked(prisma.meeting.findMany).mockResolvedValue([])
    vi.mocked(prisma.meeting.count).mockResolvedValue(0)

    await listMeetings({
      userId: 'owner-1',
      role: 'OWNER',
      page: 1,
      limit: 50,
      hasRecording: true,
      scheduled: true,
    })

    expect(prisma.meeting.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          recordingStorageKey: { not: null },
          scheduleId: { not: null },
        }),
      }),
    )
    expect(prisma.meeting.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        recordingStorageKey: { not: null },
        scheduleId: { not: null },
      }),
    })
  })

  it('filters list results to one schedule when scheduleId is requested', async () => {
    vi.mocked(prisma.meeting.findMany).mockResolvedValue([])
    vi.mocked(prisma.meeting.count).mockResolvedValue(0)

    await listMeetings({
      userId: 'owner-1',
      role: 'OWNER',
      page: 1,
      limit: 1,
      hasRecording: true,
      scheduled: true,
      scheduleId: 'schedule-1',
    })

    expect(prisma.meeting.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          recordingStorageKey: { not: null },
          scheduleId: 'schedule-1',
        }),
        take: 1,
      }),
    )
    expect(prisma.meeting.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        recordingStorageKey: { not: null },
        scheduleId: 'schedule-1',
      }),
    })
  })

  it('combines expanded filters with related-entity search', async () => {
    vi.mocked(prisma.meeting.findMany).mockResolvedValue([])
    vi.mocked(prisma.meeting.count).mockResolvedValue(0)
    const dateFrom = new Date('2026-07-01T00:00:00.000Z')
    const dateTo = new Date('2026-07-31T23:59:59.999Z')

    await listMeetings({
      userId: 'owner-1',
      role: 'OWNER',
      page: 1,
      limit: 50,
      search: 'Acme',
      accountId: 'account-1',
      projectId: 'project-1',
      meetingType: 'CLIENT_CALL',
      platform: 'ZOOM',
      dateFrom,
      dateTo,
      participantContactId: 'contact-1',
    })

    const where = expect.objectContaining({
      accountId: 'account-1',
      projectId: 'project-1',
      meetingType: 'CLIENT_CALL',
      platform: 'ZOOM',
      AND: expect.arrayContaining([
        { startTime: { gte: dateFrom } },
        { startTime: { lte: dateTo } },
        { attendees: { some: { accountContactId: 'contact-1' } } },
        expect.objectContaining({ OR: expect.any(Array) }),
      ]),
    })
    expect(prisma.meeting.findMany).toHaveBeenCalledWith(expect.objectContaining({ where }))
    expect(prisma.meeting.count).toHaveBeenCalledWith({ where })
  })

  it('keeps BD role scope when search is active', async () => {
    vi.mocked(prisma.meeting.findMany).mockResolvedValue([])
    vi.mocked(prisma.meeting.count).mockResolvedValue(0)

    await listMeetings({
      userId: 'bd-1',
      role: 'BD',
      page: 1,
      limit: 50,
      search: 'Client',
    })

    expect(prisma.meeting.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: [{ createdById: 'bd-1' }, { attendees: { some: { userId: 'bd-1' } } }],
          AND: [expect.objectContaining({ OR: expect.any(Array) })],
        }),
      }),
    )
  })
})
