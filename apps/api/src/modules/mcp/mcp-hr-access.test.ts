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
import { HR_TOOL_NAMES, defineHrTool } from './lib/hr-access'
import { hrTools } from './mcp-hr-tools'
import { denyIfReadOnly } from './lib/write-roles'
import { makeOk, z, type ToolContext } from './mcp.tool-wrapper'
import { COMPUTER_TOOL_NAMES } from './mcp-computer-tools'

function ctx(role: string, bearerKind: 'pat' | 'oauth' = 'pat'): ToolContext {
  return { userId: 'user-1', patId: 'pat', role, scopes: ['bd:read'], bearerKind }
}

async function withClient<T>(context: ToolContext, fn: (client: Client) => Promise<T>): Promise<T> {
  const server = buildServer(context)
  const client = new Client({ name: 'test-hr-access', version: '1' })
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

describe('HR MCP access', () => {
  it.each(['pat', 'oauth'] as const)('lists exactly the HR tools over %s', async (kind) => {
    expect(await toolNames(ctx('HR', kind))).toEqual(
      [...HR_TOOL_NAMES, ...COMPUTER_TOOL_NAMES].sort(),
    )
  })

  it('cannot call a BD tool', async () => {
    prisma.account.findFirst.mockClear()
    const outcome = await withClient(ctx('HR'), (client) =>
      client
        .callTool({
          name: 'get_account',
          arguments: { accountId: '00000000-0000-4000-8000-000000000001' },
        })
        .then((result) => ({ rejected: false, result }))
        .catch(() => ({ rejected: true, result: null })),
    )
    if (!outcome.rejected) expect(outcome.result?.isError).toBe(true)
    expect(prisma.account.findFirst).not.toHaveBeenCalled()
  })

  it('gets HR instructions only', () => {
    const instructions = serverInstructionsFor(ctx('HR'))
    for (const name of ['get_attendance_day', 'get_leave_requests', 'get_people_overview']) {
      expect(instructions).toContain(name)
    }
    for (const name of ['resolve_account', 'get_opportunities', 'get_my_projects']) {
      expect(instructions).not.toContain(name)
    }
  })

  it('may not write docs', () => {
    expect(denyIfReadOnly('HR')).not.toBeNull()
  })
})

describe('HR tool registry', () => {
  it('registers every HR tool name exactly once', () => {
    expect(hrTools.map((tool) => tool.name).sort()).toEqual([...HR_TOOL_NAMES].sort())
  })

  const sampleInput: Record<string, unknown> = {
    get_leave_request: { requestId: '00000000-0000-4000-8000-000000000001' },
    get_employee: { userId: '00000000-0000-4000-8000-000000000001' },
  }

  it.each(hrTools.map((tool) => [tool.name, tool] as const))(
    '%s refuses a BD caller called directly',
    async (name, tool) => {
      const result = await tool.run(sampleInput[name] ?? {}, ctx('BD'))
      expect(result.ok ? null : result.error.code).toBe('access_denied')
    },
  )
})

describe('owners see HR tools alongside the full server', () => {
  it('lists every HR tool and the BD tools', async () => {
    const names = await toolNames(ctx('OWNER'))
    expect(names).toEqual(expect.arrayContaining([...HR_TOOL_NAMES, 'resolve_account']))
  })

  it('owner instructions mention the HR tools', () => {
    expect(serverInstructionsFor(ctx('OWNER'))).toContain('get_attendance_day')
  })
})

describe('restricted owner connections do not get HR tools', () => {
  const restricted: ToolContext = { ...ctx('OWNER'), scopes: ['bd:read', 'bd:redact-finance'] }

  it('lists none of them but keeps the BD tools', async () => {
    const names = await toolNames(restricted)
    for (const name of HR_TOOL_NAMES) expect(names).not.toContain(name)
    expect(names).toContain('resolve_account')
  })

  it('instructions do not mention them', () => {
    expect(serverInstructionsFor(restricted)).not.toContain('get_attendance_day')
  })

  it.each(hrTools.map((tool) => [tool.name, tool] as const))(
    '%s refuses it when called directly',
    async (name, tool) => {
      const input =
        name === 'get_leave_request'
          ? { requestId: '00000000-0000-4000-8000-000000000001' }
          : name === 'get_employee'
            ? { userId: '00000000-0000-4000-8000-000000000001' }
            : {}
      const result = await tool.run(input, restricted)
      expect(result.ok ? null : result.error.code).toBe('access_denied')
    },
  )
})

describe.each(['BD', 'BD_MANAGER', 'BD_INTERN', 'BUILDER', 'TEAM_LEAD'])(
  '%s does not get HR tools',
  (role) => {
    it('lists none of them', async () => {
      const names = await toolNames(ctx(role))
      for (const name of HR_TOOL_NAMES) expect(names).not.toContain(name)
    })

    it('instructions do not mention them', () => {
      expect(serverInstructionsFor(ctx(role))).not.toContain('get_attendance_day')
    })
  },
)

describe('defineHrTool', () => {
  const handler = vi.fn().mockResolvedValue(makeOk({ hit: true }))
  const tool = defineHrTool<Record<string, never>, { hit: boolean }>({
    name: 'probe',
    description: 'probe',
    inputSchema: z.object({}),
    handler,
  })

  it.each(['OWNER', 'HR'])('runs the handler for %s', async (role) => {
    handler.mockClear()
    const result = await tool.run({}, ctx(role))
    expect(result.ok).toBe(true)
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it.each(['BD', 'BD_MANAGER', 'BUILDER', 'TEAM_LEAD', 'CLIENT'])(
    'refuses %s without running the handler',
    async (role) => {
      handler.mockClear()
      const result = await tool.run({}, ctx(role))
      expect(result.ok).toBe(false)
      expect(result.ok ? null : result.error.code).toBe('access_denied')
      expect(handler).not.toHaveBeenCalled()
    },
  )
})
