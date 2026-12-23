import { describe, expect, it, vi } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'

const prisma = vi.hoisted(() => ({
  account: {
    findFirst: vi
      .fn()
      .mockResolvedValue({ id: '00000000-0000-4000-8000-000000000001', name: 'Client' }),
  },
}))

vi.mock('../../shared/lib/prisma', () => ({ prisma }))
vi.mock('./mcp.audit', () => ({ writeAuditLog: vi.fn() }))

import { buildServer, serverInstructionsFor } from './mcp.server'
import { PROJECT_WORKSPACE_TOOL_NAMES } from './lib/project-workspace-access'
import { MCP_UNAVAILABLE_INSTRUCTIONS } from './lib/project-workspace-instructions'
import { denyIfReadOnly } from './lib/write-roles'
import type { ToolContext } from './mcp.tool-wrapper'
import { COMPUTER_TOOL_NAMES } from './mcp-computer-tools'

function ctx(role: string, bearerKind: 'pat' | 'oauth' = 'pat'): ToolContext {
  return { userId: 'user-1', patId: 'pat', role, scopes: ['bd:read'], bearerKind }
}

async function withClient<T>(context: ToolContext, fn: (client: Client) => Promise<T>): Promise<T> {
  const server = buildServer(context)
  const client = new Client({ name: 'test-role-access', version: '1' })
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair()
  try {
    await server.connect(serverTransport)
    await client.connect(clientTransport)
    return await fn(client)
  } finally {
    await client.close()
    await server.close()
  }
}

async function toolNames(context: ToolContext): Promise<string[]> {
  return withClient(context, async (client) =>
    (await client.listTools().catch(() => ({ tools: [] }))).tools.map((tool) => tool.name).sort(),
  )
}

async function callAccountTool(context: ToolContext) {
  return withClient(context, async (client) =>
    client
      .callTool({
        name: 'get_account',
        arguments: { accountId: '00000000-0000-4000-8000-000000000001' },
      })
      .then((result) => ({ rejected: false, result }))
      .catch(() => ({ rejected: true, result: null })),
  )
}

describe.each(['BUILDER', 'TEAM_LEAD'])('%s MCP access', (role) => {
  it.each(['pat', 'oauth'] as const)(
    'lists exactly the project workspace tools over %s',
    async (kind) => {
      expect(await toolNames(ctx(role, kind))).toEqual(
        [...PROJECT_WORKSPACE_TOOL_NAMES, ...COMPUTER_TOOL_NAMES].sort(),
      )
    },
  )

  it('cannot call an unlisted tool', async () => {
    prisma.account.findFirst.mockClear()
    const outcome = await callAccountTool(ctx(role))
    if (!outcome.rejected) {
      expect(outcome.result?.isError).toBe(true)
      expect(JSON.stringify(outcome.result)).not.toContain('"ok":true')
    }
    expect(prisma.account.findFirst).not.toHaveBeenCalled()
  })

  it('gets project workspace instructions only', () => {
    const instructions = serverInstructionsFor(ctx(role))
    for (const name of ['get_my_projects', 'get_messages', 'get_tasks', 'get_docs']) {
      expect(instructions).toContain(name)
    }
    for (const name of [
      'resolve_account',
      'get_opportunities',
      'get_meetings',
      'search_portfolio',
      'get_project_repositories',
    ]) {
      expect(instructions).not.toContain(name)
    }
  })

  it('may write docs', () => {
    expect(denyIfReadOnly(role)).toBeNull()
  })
})

describe.each(['CLIENT'])('%s MCP access', (role) => {
  it.each(['pat', 'oauth'] as const)('lists no tools over %s', async (kind) => {
    expect(await toolNames(ctx(role, kind))).toEqual([])
  })

  it('cannot call any tool', async () => {
    prisma.account.findFirst.mockClear()
    const outcome = await callAccountTool(ctx(role))
    if (!outcome.rejected) expect(outcome.result?.isError).toBe(true)
    expect(prisma.account.findFirst).not.toHaveBeenCalled()
  })

  it('gets the unavailable notice as instructions', () => {
    expect(serverInstructionsFor(ctx(role))).toBe(MCP_UNAVAILABLE_INSTRUCTIONS)
  })

  it('may not write docs', () => {
    expect(denyIfReadOnly(role)).not.toBeNull()
  })
})

describe('sales roles keep the full server', () => {
  it.each(['OWNER', 'BD', 'BD_MANAGER', 'BD_INTERN'])(
    '%s does not see get_my_projects',
    async (role) => {
      const names = await toolNames(ctx(role))
      expect(names).not.toContain('get_my_projects')
      expect(names).toEqual(
        expect.arrayContaining(['resolve_account', 'get_opportunities', 'get_meetings']),
      )
    },
  )

  it('BD instructions are unchanged', () => {
    expect(serverInstructionsFor(ctx('BD'))).toContain('resolve_account')
  })
})
