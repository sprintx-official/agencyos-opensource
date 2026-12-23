import { beforeEach, describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({
  findMeetings: vi.fn(),
  findEvents: vi.fn(),
  findInterviews: vi.fn(),
}))

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    meeting: { findMany: db.findMeetings },
    calendarEvent: { findMany: db.findEvents },
    interview: { findMany: db.findInterviews },
  },
}))

import { getBusyBlocks, mergeIntervals } from './calendar.availability'

const start = new Date('2026-09-03T00:00:00.000Z')
const end = new Date('2026-09-04T00:00:00.000Z')

beforeEach(() => {
  vi.clearAllMocks()
  db.findMeetings.mockResolvedValue([])
  db.findEvents.mockResolvedValue([])
  db.findInterviews.mockResolvedValue([])
})

describe('mergeIntervals', () => {
  it('merges overlapping and touching intervals', () => {
    expect(
      mergeIntervals([
        { start: 30, end: 40 },
        { start: 0, end: 10 },
        { start: 5, end: 20 },
        { start: 20, end: 25 },
      ]),
    ).toEqual([
      { start: 0, end: 25 },
      { start: 30, end: 40 },
    ])
  })

  it('drops empty and inverted intervals', () => {
    expect(
      mergeIntervals([
        { start: 10, end: 10 },
        { start: 20, end: 5 },
      ]),
    ).toEqual([])
  })
})

describe('getBusyBlocks', () => {
  it('returns an entry per requested user even with nothing booked', async () => {
    await expect(getBusyBlocks(['user-1', 'user-2'], start, end)).resolves.toEqual({
      'user-1': [],
      'user-2': [],
    })
  })

  it('marks every meeting participant busy, creator included', async () => {
    db.findMeetings.mockResolvedValue([
      {
        startTime: new Date('2026-09-03T09:00:00.000Z'),
        endTime: new Date('2026-09-03T10:00:00.000Z'),
        createdById: 'user-1',
        attendees: [{ userId: 'user-2' }],
      },
    ])

    const busy = await getBusyBlocks(['user-1', 'user-2'], start, end)

    expect(busy['user-1']).toEqual([
      { start: '2026-09-03T09:00:00.000Z', end: '2026-09-03T10:00:00.000Z' },
    ])
    expect(busy['user-2']).toEqual(busy['user-1'])
  })

  it('ignores participants that were not requested', async () => {
    db.findMeetings.mockResolvedValue([
      {
        startTime: new Date('2026-09-03T09:00:00.000Z'),
        endTime: new Date('2026-09-03T10:00:00.000Z'),
        createdById: 'someone-else',
        attendees: [{ userId: 'user-1' }],
      },
    ])

    const busy = await getBusyBlocks(['user-1'], start, end)

    expect(Object.keys(busy)).toEqual(['user-1'])
    expect(busy['user-1']).toHaveLength(1)
  })

  it('merges overlapping meetings, time blocks and interviews into one span', async () => {
    db.findMeetings.mockResolvedValue([
      {
        startTime: new Date('2026-09-03T09:00:00.000Z'),
        endTime: new Date('2026-09-03T10:00:00.000Z'),
        createdById: 'user-1',
        attendees: [],
      },
    ])
    db.findEvents.mockResolvedValue([
      {
        startTime: new Date('2026-09-03T09:30:00.000Z'),
        endTime: new Date('2026-09-03T11:00:00.000Z'),
        createdById: 'user-1',
        assignees: [],
      },
    ])
    db.findInterviews.mockResolvedValue([
      {
        scheduledAt: new Date('2026-09-03T14:00:00.000Z'),
        durationMinutes: 45,
        interviewerId: 'user-1',
      },
    ])

    const busy = await getBusyBlocks(['user-1'], start, end)

    expect(busy['user-1']).toEqual([
      { start: '2026-09-03T09:00:00.000Z', end: '2026-09-03T11:00:00.000Z' },
      { start: '2026-09-03T14:00:00.000Z', end: '2026-09-03T14:45:00.000Z' },
    ])
  })

  it('clamps blocks that run past the requested window', async () => {
    db.findMeetings.mockResolvedValue([
      {
        startTime: new Date('2026-09-02T22:00:00.000Z'),
        endTime: new Date('2026-09-04T02:00:00.000Z'),
        createdById: 'user-1',
        attendees: [],
      },
    ])

    const busy = await getBusyBlocks(['user-1'], start, end)

    expect(busy['user-1']).toEqual([{ start: start.toISOString(), end: end.toISOString() }])
  })

  it('never returns titles or identifiers, only times', async () => {
    db.findMeetings.mockResolvedValue([
      {
        startTime: new Date('2026-09-03T09:00:00.000Z'),
        endTime: new Date('2026-09-03T10:00:00.000Z'),
        createdById: 'user-1',
        attendees: [],
      },
    ])

    const busy = await getBusyBlocks(['user-1'], start, end)

    expect(Object.keys(busy['user-1'][0])).toEqual(['start', 'end'])
    const selected = db.findMeetings.mock.calls[0][0].select
    expect(selected.title).toBeUndefined()
    expect(selected.id).toBeUndefined()
  })
})
