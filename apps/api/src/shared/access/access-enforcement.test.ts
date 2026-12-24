import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Response } from 'express'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ModuleAccess } from '@agencyos/types'
import { toolAllowedByModules } from '../../modules/mcp/lib/module-tools'
import { authenticate } from '../middleware/auth'
import { generateAccessToken } from '../lib/tokens'
import { mayUse, setAccessStates } from './access-state'
import { SOCKET_EVENTS, maySendEvent } from './socket-events'

vi.mock('../lib/prisma', () => ({ prisma: {} }))
vi.hoisted(() => {
  process.env.JWT_SECRET = 'test-jwt-secret'
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret'
})

const custom = (modules: ModuleAccess) =>
  setAccessStates(
    new Map([['u1', { role: 'BUILDER', accessRole: { id: 'r1', name: 'R', modules } }]]),
  )
const builtIn = (role: string) => setAccessStates(new Map([['u1', { role, accessRole: null }]]))

afterEach(() => setAccessStates(new Map()))

function call(method: string, url: string, tokenRole: string) {
  const token = generateAccessToken({ userId: 'u1', role: tokenRole })
  const req = {
    method,
    originalUrl: url,
    headers: { authorization: `Bearer ${token}` },
  } as unknown as Parameters<typeof authenticate>[0]
  let status = 200
  const res = {
    status: (code: number) => {
      status = code
      return { json: () => undefined }
    },
  } as unknown as Response
  const next = vi.fn()
  authenticate(req, res, next)
  return { status, role: req.user?.role, passed: next.mock.calls.length === 1 }
}

describe('a signed-in user whose access changes', () => {
  it('loses a module on the next request with the same token', () => {
    custom({ accounts: 'MANAGE' })
    expect(call('GET', '/api/v1/accounts/x/contacts', 'BUILDER')).toMatchObject({
      passed: true,
      role: 'BD',
    })
    custom({ tasks: 'MANAGE' })
    expect(call('GET', '/api/v1/accounts/x/contacts', 'BUILDER')).toMatchObject({ status: 403 })
  })

  it('is judged by the stored role, not the one in the token', () => {
    builtIn('BUILDER')
    expect(call('GET', '/api/v1/accounts', 'OWNER').role).toBe('BUILDER')
  })

  it('keeps the token role when nothing is loaded', () => {
    expect(call('GET', '/api/v1/anything', 'HR')).toMatchObject({ passed: true, role: 'HR' })
  })
})

describe('sockets', () => {
  it('lists every event a client can send', () => {
    const dir = resolve(__dirname, '../socket')
    const events = readdirSync(dir)
      .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
      .flatMap((file) => [
        ...readFileSync(resolve(dir, file), 'utf8').matchAll(
          /socket\.on\(\s*'([a-z]+:[a-z:_-]+)'/g,
        ),
      ])
      .map((match) => match[1])
    expect(events.length).toBeGreaterThan(10)
    expect(events.filter((event) => !SOCKET_EVENTS[event])).toEqual([])
  })

  it('refuses events outside the granted modules, and writes for a viewer', () => {
    custom({ conversations: 'VIEW' })
    expect(maySendEvent('u1', 'chat:join')).toBe(true)
    expect(maySendEvent('u1', 'chat:send')).toBe(false)
    expect(maySendEvent('u1', 'blocker:lock:check')).toBe(false)
    expect(maySendEvent('u1', 'something:new')).toBe(false)
  })

  it('leaves built-in roles alone', () => {
    builtIn('BUILDER')
    expect(maySendEvent('u1', 'chat:send')).toBe(true)
    expect(maySendEvent('u1', 'something:new')).toBe(true)
  })
})

describe('MCP tools', () => {
  it('follows the granted modules', () => {
    custom({ docs: 'VIEW' })
    expect(toolAllowedByModules('get_doc', 'u1')).toBe(true)
    expect(toolAllowedByModules('update_doc', 'u1')).toBe(false)
    expect(toolAllowedByModules('get_tasks', 'u1')).toBe(false)
    expect(toolAllowedByModules('get_messages', 'u1')).toBe(false)
    expect(toolAllowedByModules('get_accounts_tomorrow', 'u1')).toBe(false)
  })

  it('leaves built-in roles alone', () => {
    builtIn('BUILDER')
    expect(toolAllowedByModules('update_doc', 'u1')).toBe(true)
    expect(mayUse('u1', ['accounts'], true)).toBe(true)
  })
})
