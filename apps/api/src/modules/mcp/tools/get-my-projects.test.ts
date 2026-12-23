import { beforeEach, describe, expect, it, vi } from 'vitest'

const prisma = vi.hoisted(() => ({
  project: { count: vi.fn(), findMany: vi.fn() },
}))

vi.mock('../../../shared/lib/prisma', () => ({ prisma }))
vi.mock('../mcp.audit', () => ({ writeAuditLog: vi.fn() }))

import { getMyProjectsTool } from './get-my-projects'

const builderId = '00000000-0000-4000-8000-000000000011'
const ctx = { patId: 'pat-1', userId: builderId, role: 'BUILDER', scopes: ['bd:read'] }

function row(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    name: `Project ${id.slice(-1)}`,
    status: 'IN_PROGRESS',
    members: [{ role: 'LEAD_BUILDER' }],
    conversations: [{ id: 'conv-1', title: 'Proj chat' }],
    ...overrides,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  prisma.project.count.mockResolvedValue(1)
  prisma.project.findMany.mockResolvedValue([row('00000000-0000-4000-8000-000000000021')])
})

describe('get_my_projects', () => {
  it('lists only projects the caller is a member of', async () => {
    await getMyProjectsTool.run({}, ctx)
    const args = prisma.project.findMany.mock.calls[0][0]
    expect(args.where).toEqual(
      expect.objectContaining({ deletedAt: null, members: { some: { userId: builderId } } }),
    )
    expect(prisma.project.count).toHaveBeenCalledWith({ where: args.where })
  })

  it('returns chat handle and role without finance or client fields', async () => {
    const result = await getMyProjectsTool.run({}, ctx)
    expect(result.ok).toBe(true)
    const item = (result as { data: { items: Record<string, unknown>[] } }).data.items[0]
    expect(item).toEqual(
      expect.objectContaining({
        myRole: 'LEAD_BUILDER',
        chat: { conversationId: 'conv-1', title: 'Proj chat' },
      }),
    )
    expect(Object.keys(item).sort()).toEqual(['appUrl', 'chat', 'id', 'myRole', 'name', 'status'])
  })

  it('chat is null when the project has no PROJECT_CHAT', async () => {
    prisma.project.findMany.mockResolvedValue([
      row('00000000-0000-4000-8000-000000000021', { conversations: [] }),
    ])
    const result = await getMyProjectsTool.run({}, ctx)
    const item = (result as { data: { items: Record<string, unknown>[] } }).data.items[0]
    expect(item.chat).toBeNull()
  })

  it('hasMore reflects count', async () => {
    prisma.project.count.mockResolvedValue(3)
    prisma.project.findMany.mockResolvedValue([
      row('00000000-0000-4000-8000-000000000021'),
      row('00000000-0000-4000-8000-000000000022'),
    ])
    const result = await getMyProjectsTool.run({ limit: 2 }, ctx)
    const data = (result as { data: { items: unknown[]; hasMore: boolean; totalCount: number } })
      .data
    expect(data.items).toHaveLength(2)
    expect(data.totalCount).toBe(3)
    expect(data.hasMore).toBe(true)
    expect(prisma.project.findMany.mock.calls[0][0].take).toBe(2)
  })
})
