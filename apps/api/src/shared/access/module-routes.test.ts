import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MODULE_KEYS, type ModuleAccess, type ModuleKey } from '@agencyos/types'
import { customRoleFor, gateFor, grantFor } from './module-routes'

const SRC = resolve(__dirname, '../..')

/** Mounts and routes that never run `authenticate`: public, webhook or their own token. */
const NOT_SIGNED_IN = [
  '/api/v1/public/',
  '/api/v1/webhooks/',
  '/api/v1/mcp',
  '/api/v1/finance-feed',
  '/api/v1/computer-orders',
  '/api/v1/calls/webhooks/',
  '/api/v1/github/connection/callback',
  '/api/v1/github/connection/install/callback',
  '/api/v1/microsoft-teams/callback',
]

const join = (prefix: string, path: string) => `${prefix}${path === '/' ? '' : path}` || '/'

function importsOf(file: string): Map<string, string> {
  const imports = new Map<string, string>()
  const source = readFileSync(file, 'utf8')
  for (const [, names, from] of source.matchAll(/^import (\{[^}]+\}|\w+) from '(\.[^']+)'/gm)) {
    for (const name of names.replace(/[{}\s]/g, ' ').split(/[ ,]+/)) {
      if (name) imports.set(name, resolve(dirname(file), `${from}.ts`))
    }
  }
  return imports
}

const METHODS = 'get|post|put|patch|delete'

/** Every `METHOD path` a router file serves, following the routers it mounts. */
function routesOf(file: string, prefix: string): { method: string; path: string }[] {
  const source = readFileSync(file, 'utf8')
  const imports = importsOf(file)
  const constants = new Map(
    [...source.matchAll(/const (\w+) = '(\/[^']*)'/g)].map(([, name, value]) => [name, value]),
  )
  const routes: { method: string; path: string }[] = []
  const add = (method: string, path: string | undefined) => {
    if (path !== undefined) routes.push({ method: method.toUpperCase(), path: join(prefix, path) })
  }
  for (const [, method, literal, name] of source.matchAll(
    new RegExp(`\\w*[Rr]outer\\s*\\.(${METHODS})\\(\\s*(?:'([^']*)'|(\\w+),)`, 'g'),
  )) {
    add(method, literal ?? constants.get(name))
  }
  for (const [, path, chain] of source.matchAll(/\.route\((\w+|'[^']*')\)([\s\S]*?)\n\n/g)) {
    for (const [, method] of chain.matchAll(new RegExp(`\\.(${METHODS})\\(`, 'g'))) {
      add(method, path.startsWith("'") ? path.slice(1, -1) : constants.get(path))
    }
  }
  const shared = /registerConversationMessageRoutes\(\w+, \{[\s\S]*?\}\)/.exec(source)?.[0]
  if (shared) {
    const at = /prefix: '([^']*)'/.exec(shared)?.[1] ?? ''
    const helper = readFileSync(resolve(SRC, 'shared/lib/conversation-message-routes.ts'), 'utf8')
    for (const [, method, path] of helper.matchAll(
      new RegExp(`router\\.(${METHODS})\\(\\s*\`\\$\\{prefix\\}([^\`]*)\``, 'g'),
    )) {
      add(method, `${at}${path}`)
    }
  }
  for (const [, path, args] of source.matchAll(
    /\w*[Rr]outer\s*\.use\(\s*(?:'([^']*)',\s*)?([\w, ]+)\)/g,
  )) {
    for (const name of args.split(',').map((arg) => arg.trim())) {
      const child = imports.get(name)
      if (child && /Router(\(\)|\b.*= Router)/.test(readFileSync(child, 'utf8'))) {
        routes.push(...routesOf(child, join(prefix, path ?? '/')))
      }
    }
  }
  return routes
}

function allRoutes() {
  const index = resolve(SRC, 'index.ts')
  const imports = importsOf(index)
  const source = readFileSync(index, 'utf8')
  const mounts = [...source.matchAll(/^app\.use\('([^']+)', (\w+)\)/gm)]
  return mounts.flatMap(([, prefix, name]) => {
    const file = imports.get(name)
    if (!file) throw new Error(`cannot find the router mounted at ${prefix}`)
    return routesOf(file, prefix === '/' ? '' : prefix)
  })
}

const signedInRoutes = allRoutes()
  .filter(({ path }) => path.startsWith('/api/v1/'))
  .filter(({ path }) => !NOT_SIGNED_IN.some((open) => path.startsWith(open)))
  .map(({ method, path }) => ({ method, path: path.replace(/:\w+/g, 'x') }))

describe('module route map', () => {
  it('finds the API routes', () => {
    expect(signedInRoutes.length).toBeGreaterThan(550)
  })

  it('has a rule for every signed-in route', () => {
    const unmapped = signedInRoutes.filter(({ method, path }) => !gateFor(method, path))
    expect(unmapped).toEqual([])
  })

  it('refuses a route nobody mapped', () => {
    const everything = Object.fromEntries(MODULE_KEYS.map((k) => [k, 'MANAGE'])) as ModuleAccess
    expect(customRoleFor(everything, 'GET', '/api/v1/brand-new-thing')).toBeNull()
  })

  it('matches however the URL is written', () => {
    expect(gateFor('GET', '/API/V1/Accounts/?page=2')).toEqual(['accounts'])
  })
})

/** One endpoint that belongs to each module alone. */
const OWN_ENDPOINT: Record<ModuleKey, string> = {
  dashboard: '/dashboard/stats',
  projects: '/deliverables',
  tasks: '/tasks',
  blockers: '/blockers',
  conversations: '/conversations/x/media',
  meetings: '/meetings',
  calendar: '/calendar/timeline',
  files: '/files',
  docs: '/docs',
  activity: '/activity',
  accounts: '/accounts/meta/tags',
  opportunities: '/opportunities',
  salesChannels: '/sales-channels',
  portfolio: '/portfolio',
  importChat: '/import/batches',
  attendance: '/attendance/me',
  teamAttendance: '/attendance/team',
  leave: '/leaves/allocations',
  employees: '/employees',
  assets: '/assets',
}

/** Modules that include another's endpoint by design. */
const ALSO_OPENS: Partial<Record<ModuleKey, ModuleKey[]>> = {
  teamAttendance: ['attendance'],
}

describe.each(MODULE_KEYS)('a role with only %s', (only) => {
  const access: ModuleAccess = { [only]: 'MANAGE' }

  it('opens that module and no other', () => {
    const opened = MODULE_KEYS.filter((key) => {
      const grant = grantFor(access, 'GET', `/api/v1${OWN_ENDPOINT[key]}`)
      return grant && !grant.lookup
    })
    expect(new Set(opened)).toEqual(new Set([only, ...(ALSO_OPENS[only] ?? [])]))
  })

  it('never reaches owner or user administration', () => {
    const refused = [
      ['GET', '/access-roles'],
      ['POST', '/access-roles'],
      ['PUT', '/access-roles/assignments/x'],
      ['PATCH', '/users/x/role'],
      ['PATCH', '/users/x/status'],
      ['PATCH', '/users/x/password'],
      ['POST', '/users/invite'],
      ['PATCH', '/policy'],
      ['GET', '/trash'],
      ['POST', '/teams'],
    ]
    expect(refused.filter(([m, p]) => customRoleFor(access, m, `/api/v1${p}`))).toEqual([])
  })

  it('never runs as an owner', () => {
    const roles = signedInRoutes.map(({ method, path }) => customRoleFor(access, method, path))
    expect(roles).not.toContain('OWNER')
  })
})

describe('a role with no modules', () => {
  it('reaches its own account and nothing of any module', () => {
    expect(customRoleFor({}, 'GET', '/api/v1/auth/me')).toBe('BUILDER')
    const opened = MODULE_KEYS.filter((key) =>
      customRoleFor({}, 'GET', `/api/v1${OWN_ENDPOINT[key]}`),
    )
    expect(opened).toEqual([])
  })
})

describe('view and manage', () => {
  it('lets a viewer read and not write', () => {
    const access: ModuleAccess = { accounts: 'VIEW' }
    expect(customRoleFor(access, 'GET', '/api/v1/accounts')).toBe('BD')
    expect(customRoleFor(access, 'POST', '/api/v1/accounts')).toBeNull()
    expect(customRoleFor(access, 'DELETE', '/api/v1/accounts/x')).toBeNull()
  })

  it('lets a viewer open a project chat', () => {
    const access: ModuleAccess = { conversations: 'VIEW' }
    expect(customRoleFor(access, 'POST', '/api/v1/projects/x/chat/ensure')).toBe('BUILDER')
    expect(customRoleFor(access, 'POST', '/api/v1/projects/x/chat/messages')).toBeNull()
  })

  it('writes only through a module it manages', () => {
    const access: ModuleAccess = { conversations: 'VIEW', tasks: 'MANAGE' }
    expect(customRoleFor(access, 'POST', '/api/v1/uploads')).toBe('BUILDER')
    expect(customRoleFor(access, 'POST', '/api/v1/dms/with/x')).toBeNull()
  })
})
