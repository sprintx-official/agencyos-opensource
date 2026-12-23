import { beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  user: {
    findMany: vi.fn(),
  },
  timeEntry: {
    findMany: vi.fn(),
  },
  activeTaskTimer: {
    findMany: vi.fn(),
  },
}))

vi.mock('../../../shared/lib/prisma', () => ({
  prisma: prismaMock,
}))

describe('team hours service', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.setSystemTime(new Date('2026-07-16T10:00:00.000Z'))
  })

  it('includes running timers in the member day total and breakdown', async () => {
    const { getTeamHours } = await import('../team-hours.service')
    prismaMock.user.findMany.mockResolvedValueOnce([
      {
        id: '22222222-2222-4222-8222-222222222222',
        firstName: 'Builder',
        lastName: 'User',
        avatarUrl: null,
        role: 'BUILDER',
      },
    ])
    prismaMock.timeEntry.findMany.mockResolvedValueOnce([])
    prismaMock.activeTaskTimer.findMany.mockResolvedValueOnce([
      {
        id: 'timer-1',
        userId: '22222222-2222-4222-8222-222222222222',
        taskId: 'task-1',
        startedAt: new Date('2026-07-16T08:00:00.000Z'),
        task: {
          title: 'Build timer',
          project: { id: 'project-1', name: 'Project One' },
          deliverable: null,
        },
      },
    ])

    const result = await getTeamHours('2026-07-13')
    const day = result.groups[0].users[0].daily.find((d) => d.date === '2026-07-16')

    expect(day?.total).toBe(2)
    expect(day?.breakdown).toEqual([
      expect.objectContaining({
        isRunningTimer: true,
        taskId: 'task-1',
        userId: '22222222-2222-4222-8222-222222222222',
        hours: 2,
      }),
    ])
    vi.useRealTimers()
  })

  it('keeps task-backed time entries editable from the team hours breakdown', async () => {
    const { getTeamHours } = await import('../team-hours.service')
    prismaMock.user.findMany.mockResolvedValueOnce([
      {
        id: '22222222-2222-4222-8222-222222222222',
        firstName: 'Builder',
        lastName: 'User',
        avatarUrl: null,
        role: 'BUILDER',
      },
    ])
    prismaMock.timeEntry.findMany.mockResolvedValueOnce([
      {
        userId: '22222222-2222-4222-8222-222222222222',
        date: new Date('2026-07-16T00:00:00.000Z'),
        hours: 1.5,
        taskId: 'task-1',
        task: { id: 'task-1', title: 'Build table editor' },
        project: { id: 'project-1', name: 'Project One' },
        deliverable: null,
      },
    ])
    prismaMock.activeTaskTimer.findMany.mockResolvedValueOnce([])

    const result = await getTeamHours('2026-07-13')
    const day = result.groups[0].users[0].daily.find((d) => d.date === '2026-07-16')

    expect(day?.breakdown).toEqual([
      expect.objectContaining({
        projectId: 'task:task-1',
        projectName: 'Project One • Build table editor',
        taskId: 'task-1',
        taskTitle: 'Build table editor',
        userId: '22222222-2222-4222-8222-222222222222',
        hours: 1.5,
      }),
    ])
    vi.useRealTimers()
  })
})
