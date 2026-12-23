import { beforeEach, describe, expect, it, vi } from 'vitest'

const prisma = vi.hoisted(() => ({ user: { findMany: vi.fn() } }))

vi.mock('../../../shared/lib/prisma', () => ({ prisma }))
vi.mock('../mcp.audit', () => ({ writeAuditLog: vi.fn() }))

import { findPeopleTool } from './find-people'
import { GHAZI_USER_ID } from '../../project-assistant/ghazi.constants'

const owner = { patId: 'p', userId: 'u1', role: 'OWNER', scopes: ['bd:read'] }

describe('find_people', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    prisma.user.findMany.mockResolvedValue([])
  })

  it('refuses connections without full owner read access', async () => {
    const result = await findPeopleTool.run({ query: 'henry' }, { ...owner, role: 'BD' })

    expect(result).toMatchObject({ ok: false, error: { code: 'access_denied' } })
    expect(prisma.user.findMany).not.toHaveBeenCalled()
  })

  it('ANDs each query word across name and email and excludes Ghazi', async () => {
    await findPeopleTool.run({ query: ' henry  ali ' }, owner)

    const args = prisma.user.findMany.mock.calls[0][0]
    expect(args.where.AND).toHaveLength(2)
    expect(args.where.AND[0].OR).toEqual([
      { firstName: { contains: 'henry', mode: 'insensitive' } },
      { lastName: { contains: 'henry', mode: 'insensitive' } },
      { email: { contains: 'henry', mode: 'insensitive' } },
    ])
    expect(args.where.id).toEqual({ not: GHAZI_USER_ID })
    expect(args.where.status).toBe('ACTIVE')
    expect(args.where.deletedAt).toBeNull()
    expect(args.take).toBe(10)
  })

  it('returns names and roles', async () => {
    prisma.user.findMany.mockResolvedValue([
      { id: 'u2', firstName: 'Henry', lastName: 'Ali', role: 'BUILDER', designation: null },
    ])

    const result = await findPeopleTool.run({ query: 'henry' }, owner)

    expect(result).toEqual({
      ok: true,
      data: { items: [{ userId: 'u2', name: 'Henry Ali', role: 'BUILDER', designation: null }] },
    })
  })
})
