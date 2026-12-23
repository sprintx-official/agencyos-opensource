import { describe, expect, it, vi } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'

vi.mock('../../shared/lib/prisma', () => ({ prisma: {} }))
vi.mock('./mcp.audit', () => ({ writeAuditLog: vi.fn() }))

import { buildServer, serverInstructionsFor } from './mcp.server'
import type { ToolContext } from './mcp.tool-wrapper'

const CHAT_TOOLS = ['find_people', 'get_inbox', 'send_message']
const CHAT_HEADING = '# Your chats (personal owner connection)'

function ctx(role: string, scopes: string[] = ['bd:read']): ToolContext {
  return { userId: 'u1', patId: 'p', role, scopes }
}

async function listTools(context: ToolContext) {
  const server = buildServer(context)
  const client = new Client({ name: 'test-chat-access', version: '1' })
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
  try {
    await server.connect(serverTransport)
    await client.connect(clientTransport)
    return (await client.listTools().catch(() => ({ tools: [] }))).tools
  } finally {
    await client.close()
    await server.close()
  }
}

describe('owner chat tools', () => {
  it('lists the chat tools for a personal owner connection', async () => {
    const tools = await listTools(ctx('OWNER'))
    const names = tools.map((tool) => tool.name)

    expect(names).toEqual(expect.arrayContaining(CHAT_TOOLS))
    expect(tools.find((tool) => tool.name === 'send_message')?.annotations).toEqual({
      readOnlyHint: false,
      destructiveHint: true,
      openWorldHint: true,
    })
  })

  it.each(['BD', 'BD_MANAGER', 'BUILDER', 'TEAM_LEAD', 'HR'])(
    'hides the chat tools from %s',
    async (role) => {
      const names = (await listTools(ctx(role))).map((tool) => tool.name)

      expect(names.filter((name) => CHAT_TOOLS.includes(name))).toEqual([])
    },
  )

  it('hides the chat tools from a restricted owner connection', async () => {
    const tools = await listTools(ctx('OWNER', ['bd:read', 'bd:redact-finance']))

    expect(tools.map((tool) => tool.name).filter((name) => CHAT_TOOLS.includes(name))).toEqual([])
  })

  it('adds the chat instructions only for a personal owner connection', () => {
    expect(serverInstructionsFor(ctx('OWNER'))).toContain(CHAT_HEADING)
    expect(serverInstructionsFor(ctx('OWNER', ['bd:read', 'bd:redact-finance']))).not.toContain(
      CHAT_HEADING,
    )
    expect(serverInstructionsFor(ctx('BD'))).not.toContain(CHAT_HEADING)
  })
})
