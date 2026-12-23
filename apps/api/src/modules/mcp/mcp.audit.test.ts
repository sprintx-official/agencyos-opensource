import { beforeEach, describe, expect, it, vi } from 'vitest'

const create = vi.hoisted(() => vi.fn())
vi.mock('../../shared/lib/prisma', () => ({ prisma: { mcpAuditLog: { create } } }))

import { writeAuditLog } from './mcp.audit'

const base = { userId: 'user-1', tool: 'get_projects', args: {}, ok: true, durationMs: 5 }

beforeEach(() => {
  create.mockReset()
  create.mockResolvedValue({})
})

describe('writeAuditLog', () => {
  it('records the personal access token for PAT callers', () => {
    writeAuditLog({ ...base, patId: 'pat-1', bearerKind: 'pat' })

    const data = create.mock.calls[0][0].data
    expect(data.patId).toBe('pat-1')
    expect(data.oauthClientId).toBeUndefined()
  })

  it('records the OAuth client instead of a PAT for OAuth callers', () => {
    writeAuditLog({ ...base, patId: 'client-abc', bearerKind: 'oauth' })

    const data = create.mock.calls[0][0].data
    expect(data.oauthClientId).toBe('client-abc')
    expect(data.patId).toBeUndefined()
  })
})
