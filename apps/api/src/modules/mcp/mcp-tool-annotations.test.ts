import { describe, expect, it, vi } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'

vi.mock('../../shared/lib/prisma', () => ({ prisma: {} }))
vi.mock('./mcp.audit', () => ({ writeAuditLog: vi.fn() }))

import { buildServer } from './mcp.server'
import type { ToolContext } from './mcp.tool-wrapper'

const owner: ToolContext = { userId: 'u1', patId: 'p', role: 'OWNER', scopes: ['bd:read'] }

async function listTools(context: ToolContext) {
  const server = buildServer(context)
  const client = new Client({ name: 'test-annotations', version: '1' })
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
  try {
    await server.connect(serverTransport)
    await client.connect(clientTransport)
    return (await client.listTools()).tools
  } finally {
    await client.close()
    await server.close()
  }
}

describe('MCP tool annotations', () => {
  it('advertises read-only annotations on get_messages and search_messages', async () => {
    const tools = await listTools(owner)
    const byName = new Map(tools.map((tool) => [tool.name, tool]))

    expect(byName.get('get_messages')?.annotations).toEqual({ readOnlyHint: true })
    expect(byName.get('search_messages')?.annotations).toEqual({ readOnlyHint: true })
  })
})
