import { beforeEach, describe, expect, it, vi } from 'vitest'

const prisma = vi.hoisted(() => ({
  task: { count: vi.fn(), findMany: vi.fn(), findFirst: vi.fn() },
}))

vi.mock('../../../shared/lib/prisma', () => ({ prisma }))
vi.mock('../mcp.audit', () => ({ writeAuditLog: vi.fn() }))

import { getTasksTool } from './get-tasks'

const accountId = '00000000-0000-4000-8000-000000000001'
const projectId = '00000000-0000-4000-8000-000000000002'
const deliverableId = '00000000-0000-4000-8000-000000000003'
const assigneeId = '00000000-0000-4000-8000-000000000004'
const taskId = '00000000-0000-4000-8000-000000000005'
const creatorId = '00000000-0000-4000-8000-000000000006'
const createdAt = new Date('2026-07-29T00:00:00.000Z')

function ctx(role: string) {
  return { patId: 'pat-1', userId: assigneeId, role, scopes: ['bd:read'] }
}

function listRow(overrides: Record<string, unknown> = {}) {
  return {
    id: taskId,
    title: 'Launch',
    status: 'IN_PROGRESS',
    priority: 'HIGH',
    dueDate: new Date('2026-08-01T00:00:00.000Z'),
    completedAt: null,
    createdAt,
    updatedAt: new Date('2026-07-29T01:00:00.000Z'),
    assignedTo: { id: assigneeId, firstName: 'Ayesha', lastName: 'Kerr' },
    account: { id: accountId, name: 'Acme' },
    project: { id: projectId, name: 'AgencyOS' },
    deliverable: { id: deliverableId, name: 'MCP' },
    ...overrides,
  }
}

function detailRow() {
  return {
    ...listRow(),
    description: 'Ship the final build',
    isRecurring: false,
    recurringInterval: null,
    assignedToId: assigneeId,
    assignedById: creatorId,
    projectId,
    accountId,
    deliverableId,
    startDate: null,
    timeEstimate: { toString: () => '8' },
    releaseNotes: 'Ready for release',
    demoRecordingUrl: 'https://example.com/demo',
    assignedBy: { id: creatorId, firstName: 'Sam', lastName: 'Brooks' },
    checklistItems: [{ id: 'check-1', title: 'Test', isCompleted: true, order: 0 }],
    tags: [{ tag: { id: 'tag-1', name: 'Backend', color: '#000000' } }],
    attachments: [
      {
        id: 'file-1',
        fileName: 'spec.pdf',
        fileSize: 100,
        exactFileSize: '100',
        mimeType: 'application/pdf',
        createdAt,
      },
    ],
    timeEntries: [
      {
        id: 'time-1',
        hours: { toString: () => '2.5' },
        date: createdAt,
        description: 'Implementation',
        createdAt,
        user: { id: assigneeId, firstName: 'Ayesha', lastName: 'Kerr' },
      },
    ],
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  prisma.task.count.mockResolvedValue(0)
  prisma.task.findMany.mockResolvedValue([])
})

describe('get_tasks access', () => {
  it.each(['OWNER', 'HR'])('%s receives unrestricted active-task scope', async (role) => {
    await getTasksTool.run({}, ctx(role))
    const where = prisma.task.count.mock.calls[0][0].where

    expect(where.AND).toContainEqual({
      OR: [{ projectId: null }, { project: { is: { deletedAt: null } } }],
    })
    expect(JSON.stringify(where)).not.toContain('members')
    expect(JSON.stringify(where)).not.toContain('assignments')
  })

  it('applies BD access to count and list', async () => {
    await getTasksTool.run({}, ctx('BD'))
    const scope = expect.objectContaining({
      OR: expect.arrayContaining([
        { assignedToId: assigneeId },
        { project: { createdById: assigneeId } },
      ]),
    })

    expect(prisma.task.count.mock.calls[0][0].where.AND).toContainEqual(scope)
    expect(prisma.task.findMany.mock.calls[0][0].where.AND).toContainEqual(scope)
  })

  it('applies BUILDER project and unscoped access', async () => {
    await getTasksTool.run({}, ctx('BUILDER'))

    expect(prisma.task.count.mock.calls[0][0].where.AND).toContainEqual({
      OR: [
        { project: { members: { some: { userId: assigneeId } } } },
        {
          projectId: null,
          OR: expect.arrayContaining([{ assignedToId: assigneeId }, { assignedById: assigneeId }]),
        },
      ],
    })
  })

  it('denies CLIENT', async () => {
    const result = await getTasksTool.run({}, ctx('CLIENT'))

    expect(result).toMatchObject({ ok: false, error: { code: 'access_denied' } })
    expect(prisma.task.count).not.toHaveBeenCalled()
  })
})

describe('get_tasks list mode', () => {
  it('applies every optional filter to count and list queries', async () => {
    await getTasksTool.run(
      {
        accountId,
        projectId,
        deliverableId,
        assignedToId: assigneeId,
        status: ['IN_PROGRESS'],
        priority: ['HIGH'],
        search: 'launch',
      },
      ctx('OWNER'),
    )

    for (const call of [
      prisma.task.count.mock.calls[0][0],
      prisma.task.findMany.mock.calls[0][0],
    ]) {
      expect(call.where.AND).toEqual(
        expect.arrayContaining([
          { accountId },
          { projectId },
          { deliverableId },
          { assignedToId: assigneeId },
          { status: { in: ['IN_PROGRESS'] } },
          { priority: { in: ['HIGH'] } },
          { title: { contains: 'launch', mode: 'insensitive' } },
        ]),
      )
    }
  })

  it('maps list context and over-fetches for honest cursor pagination', async () => {
    prisma.task.count.mockResolvedValue(2)
    prisma.task.findMany.mockResolvedValue([
      listRow(),
      listRow({
        id: creatorId,
        createdAt: new Date('2026-07-28T00:00:00.000Z'),
      }),
    ])

    const result = await getTasksTool.run({ limit: 1 }, ctx('OWNER'))

    expect(prisma.task.findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 2 }))
    expect(result).toMatchObject({
      ok: true,
      data: {
        totalCount: 2,
        hasMore: true,
        items: [
          {
            id: taskId,
            appUrl: `http://localhost:5173/tasks/${taskId}`,
            title: 'Launch',
            assignee: { id: assigneeId, name: 'Ayesha Kerr' },
            account: { id: accountId, name: 'Acme' },
            project: { id: projectId, name: 'AgencyOS' },
            deliverable: { id: deliverableId, name: 'MCP' },
          },
        ],
      },
    })
    if (!result.ok) throw new Error('Expected successful task list')
    expect((result.data as { nextCursor: string | null }).nextCursor).toEqual(expect.any(String))
  })

  it('applies the decoded cursor predicate', async () => {
    prisma.task.findMany.mockResolvedValue([listRow(), listRow({ id: creatorId })])
    const first = await getTasksTool.run({ limit: 1 }, ctx('OWNER'))
    if (!first.ok) throw new Error('Expected successful first page')
    const nextCursor = (first.data as { nextCursor: string | null }).nextCursor

    vi.clearAllMocks()
    prisma.task.count.mockResolvedValue(2)
    prisma.task.findMany.mockResolvedValue([])
    await getTasksTool.run({ limit: 1, cursor: nextCursor! }, ctx('OWNER'))

    expect(prisma.task.findMany.mock.calls[0][0].where.AND).toContainEqual({
      OR: [
        { createdAt: { lt: expect.any(Date) } },
        {
          AND: [{ createdAt: expect.any(Date) }, { id: { lt: expect.any(String) } }],
        },
      ],
    })
  })

  it('rejects an invalid cursor before querying', async () => {
    const result = await getTasksTool.run({ cursor: 'broken' }, ctx('OWNER'))

    expect(result).toMatchObject({ ok: false, error: { code: 'invalid_cursor' } })
    expect(prisma.task.count).not.toHaveBeenCalled()
    expect(prisma.task.findMany).not.toHaveBeenCalled()
  })
})

describe('get_tasks detail mode', () => {
  it('returns full task context under the same role scope', async () => {
    prisma.task.findFirst.mockResolvedValue(detailRow())

    const result = await getTasksTool.run(
      { taskId, accountId, status: ['DONE'], cursor: 'ignored' },
      ctx('BD'),
    )

    expect(result).toMatchObject({
      ok: true,
      data: {
        task: {
          id: taskId,
          description: 'Ship the final build',
          timeEstimate: '8',
          assignedBy: { id: creatorId, name: 'Sam Brooks' },
          checklistItems: [{ id: 'check-1', isCompleted: true }],
          tags: [{ id: 'tag-1', name: 'Backend', color: '#000000' }],
          attachments: [{ id: 'file-1', fileName: 'spec.pdf' }],
          timeEntries: [{ id: 'time-1', hours: '2.5', user: { name: 'Ayesha Kerr' } }],
        },
      },
    })
    expect(prisma.task.findFirst.mock.calls[0][0].where).toEqual(
      expect.objectContaining({
        id: taskId,
        deletedAt: null,
        AND: expect.arrayContaining([
          { OR: [{ projectId: null }, { project: { is: { deletedAt: null } } }] },
          expect.objectContaining({ OR: expect.any(Array) }),
        ]),
      }),
    )
    expect(prisma.task.count).not.toHaveBeenCalled()
    expect(prisma.task.findMany).not.toHaveBeenCalled()
  })

  it('hides missing or inaccessible task details', async () => {
    prisma.task.findFirst.mockResolvedValue(null)

    const result = await getTasksTool.run({ taskId }, ctx('BD'))

    expect(result).toMatchObject({ ok: false, error: { code: 'not_found' } })
  })
})
