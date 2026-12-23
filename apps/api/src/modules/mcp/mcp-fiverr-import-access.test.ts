import { describe, expect, it, vi } from 'vitest'

vi.mock('../../shared/lib/prisma', () => ({ prisma: {} }))
vi.mock('./mcp.audit', () => ({ writeAuditLog: vi.fn() }))

import { toolsForContext } from './mcp.server'
import { importFiverrConversationTool } from './tools/import-fiverr-conversation'
import type { ToolContext } from './mcp.tool-wrapper'

const ctx = (role: string, scopes = ['bd:read']): ToolContext => ({
  userId: 'u1',
  patId: 'p',
  role,
  scopes,
})

const hasTool = (context: ToolContext) =>
  toolsForContext(context).some((t) => t.name === 'import_fiverr_conversation')

describe('import_fiverr_conversation access', () => {
  it('is offered to owner and BD connections', () => {
    expect(hasTool(ctx('OWNER'))).toBe(true)
    expect(hasTool(ctx('BD'))).toBe(true)
  })

  it('is hidden from builders and finance-redacted assistants', () => {
    expect(hasTool(ctx('BUILDER'))).toBe(false)
    expect(hasTool(ctx('OWNER', ['bd:read', 'bd:redact-finance']))).toBe(false)
  })

  it('refuses a builder that calls it directly', async () => {
    const result = await importFiverrConversationTool.run(
      {
        clientUsername: 'client1',
        messages: [{ id: '1', senderUsername: 'client1', text: 'hi', sentAt: 1765000000 }],
      },
      ctx('BUILDER'),
    )
    expect(result).toMatchObject({ ok: false, error: { code: 'access_denied' } })
  })
})
