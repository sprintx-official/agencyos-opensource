import {
  CUSTOM_ROLE_BASE,
  MODULES,
  grantedModule,
  type ModuleAccess,
  type ModuleKey,
} from '@agencyos/types'
import { LOOKUPS, type Lookup } from './lookups'

/*
 * Which module owns each signed-in API route. Only custom roles are checked against it; built-in
 * roles are untouched. A route with no rule is refused, and module-routes.test.ts fails on it.
 *
 * `self`: every team member's own account, and shared pickers.
 * `builtin`: never grantable (user administration, settings, trash, role management).
 *
 * In a pattern `:` is one segment and a trailing `**` is the rest, including nothing.
 */

type Gate = 'self' | 'builtin' | readonly ModuleKey[]
type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | '*'

interface Rule {
  method: Method
  pattern: RegExp
  gate: Gate
}

function compile(path: string): RegExp {
  const source = path
    .replace(/:/g, '[^/]+')
    .replace(/\/\*\*$/, '(?:/.*)?')
    .replace(/\//g, '\\/')
  return new RegExp(`^${source}$`)
}

function rule(method: Method, path: string, gate: Gate): Rule {
  return { method, pattern: compile(path), gate }
}

const ATTENDANCE: ModuleKey[] = ['attendance', 'teamAttendance']
const LEAVE_SELF: ModuleKey[] = ['attendance', 'teamAttendance', 'leave']
// Accounts reads only imported client conversations; see the import routers.
const CONVERSATION_READERS: ModuleKey[] = ['conversations', 'importChat', 'accounts']
/** Modules whose records can carry attachments. */
const ATTACHMENT_HOLDERS: ModuleKey[] = [
  'files',
  'projects',
  'tasks',
  'blockers',
  'conversations',
  'docs',
  'meetings',
  'accounts',
  'opportunities',
  'portfolio',
  'hiring',
  'assets',
]

const RULES: Rule[] = [
  // Own account and shared pickers
  rule('*', '/auth/**', 'self'),
  rule('*', '/notifications/**', 'self'),
  rule('*', '/user-view-preferences/**', 'self'),
  rule('*', '/personal-access-tokens/**', 'self'),
  rule('*', '/oauth/consent/**', 'self'),
  rule('GET', '/presence', 'self'),
  rule('GET', '/policy/**', 'self'),
  rule('GET', '/users/designations', 'self'),
  rule('GET', '/users/:', 'self'),
  rule('PUT', '/users/:', 'self'),
  rule('GET', '/users/:/avatar-url', 'self'),
  rule('POST', '/users/:/avatar', 'self'),
  rule('DELETE', '/users/:/avatar', 'self'),
  rule('PATCH', '/users/me/hide-finance', 'builtin'),

  // Never grantable
  rule('*', '/access-roles/**', 'builtin'),
  rule('*', '/trash/**', 'builtin'),
  rule('*', '/policy/**', 'builtin'),
  rule('*', '/client-chat/**', 'builtin'),
  rule('*', '/users/invite', 'builtin'),
  rule('*', '/users/:/client-projects', 'builtin'),
  rule('*', '/users/:/status', 'builtin'),
  rule('*', '/users/:/role', 'builtin'),
  rule('*', '/users/:/designation', 'builtin'),
  rule('*', '/users/:/password', 'builtin'),
  rule('*', '/teams/**', 'builtin'),

  // People
  rule('POST', '/attendance/check-in', ATTENDANCE),
  rule('POST', '/attendance/check-out', ATTENDANCE),
  rule('POST', '/attendance/break/**', ATTENDANCE),
  rule('GET', '/attendance/me/**', ATTENDANCE),
  rule('*', '/attendance/**', ['teamAttendance']),
  rule('*', '/shifts/**', ['teamAttendance']),
  rule('*', '/users/shift/bulk-assign', ['teamAttendance']),
  rule('*', '/users/:/shift', ['teamAttendance']),
  rule('*', '/hours-sheet/**', ATTENDANCE),
  rule('GET', '/work-status/me/**', ATTENDANCE),
  rule('POST', '/work-status/bench-requests', ATTENDANCE),
  rule('POST', '/work-status/team-bench', ATTENDANCE),
  rule('*', '/work-status/bulk/**', ['employees', 'teamAttendance']),
  rule('GET', '/work-status/review-queue', ['employees', 'teamAttendance']),
  rule('GET', '/work-status/exceptions', ['employees', 'teamAttendance']),
  rule('PATCH', '/work-status/bench-requests/:/review', ['employees', 'teamAttendance']),
  rule('PATCH', '/work-status/days/:/override', ['employees', 'teamAttendance']),

  rule('*', '/leaves/admin/**', ['leave']),
  rule('*', '/leaves/deductions/**', ['leave']),
  rule('*', '/leaves/allocations', ['leave']),
  rule('*', '/leaves/anniversary-allocations', ['leave']),
  rule('GET', '/leaves/requests', ['leave']),
  rule('GET', '/leaves/requests/:', LEAVE_SELF),
  rule('GET', '/leaves/balance', LEAVE_SELF),
  rule('GET', '/leaves/my-requests', LEAVE_SELF),
  rule('GET', '/leaves/inbox/**', LEAVE_SELF),
  rule('POST', '/leaves/apply', LEAVE_SELF),
  rule('POST', '/leaves/:/cancel', LEAVE_SELF),
  rule('POST', '/leaves/:/manager-approve', LEAVE_SELF),
  rule('POST', '/leaves/:/manager-reject', LEAVE_SELF),
  rule('POST', '/leaves/:/approve', ['leave']),
  rule('POST', '/leaves/:/reject', ['leave']),
  rule('POST', '/leaves/:/admin-cancel', ['leave']),
  rule('POST', '/leaves/:/revoke', ['leave']),
  rule('DELETE', '/leaves/:', ['leave']),

  rule('*', '/employees/**', ['employees']),
  rule('*', '/people-overview/**', ['employees']),
  rule('*', '/assets/**', ['assets']),
  rule('*', '/hiring/**', ['hiring']),

  // Sales
  rule('*', '/accounts/**', ['accounts']),
  rule('*', '/opportunities/**', ['opportunities']),
  rule('*', '/sales-channels/**', ['salesChannels']),
  rule('*', '/fiverr-dashboard/**', ['salesChannels']),
  rule('*', '/portfolio/**', ['portfolio']),
  // Conversation lists and messages live under /import; the service still limits what a role sees.
  rule('GET', '/import/conversations', CONVERSATION_READERS),
  rule('GET', '/import/conversations/:/messages/**', CONVERSATION_READERS),
  rule('POST', '/import/conversations/:/messages', ['conversations', 'importChat', 'accounts']),
  rule('*', '/import/**', ['importChat']),
  rule('*', '/uploads/import-attachments/**', ['importChat']),

  // Work
  rule('*', '/dashboard/**', ['dashboard']),
  rule('*', '/team-lead-dashboard/**', ['dashboard']),
  rule('*', '/activity/**', ['activity']),
  rule('*', '/projects/:/chat/**', ['conversations']),
  rule('GET', '/projects/:/files', ['files', 'projects']),
  rule('GET', '/projects/:/files', ['files', 'projects']),
  rule('*', '/projects/**', ['projects']),
  rule('*', '/deliverables/**', ['projects']),
  rule('*', '/credentials/**', ['projects']),
  rule('*', '/vault/**', ['projects']),
  rule('*', '/github/**', ['projects']),
  rule('*', '/tasks/**', ['tasks']),
  rule('*', '/blockers/**', ['blockers']),
  rule('*', '/channels/**', ['conversations']),
  rule('*', '/dms/**', ['conversations']),
  rule('*', '/conversations/**', ['conversations']),
  rule('*', '/conversation-settings/**', ['conversations']),
  rule('*', '/pinned-conversations/**', ['conversations']),
  rule('*', '/search/**', ['conversations']),
  rule('*', '/calls/**', ['conversations']),
  rule('*', '/gifs/**', ['conversations']),
  rule('*', '/stickers/**', ['conversations']),
  rule('*', '/microsoft-teams/**', ['conversations']),
  rule('*', '/meetings/**', ['meetings']),
  rule('*', '/calendar/**', ['calendar']),
  rule('*', '/docs/**', ['docs']),
  rule('*', '/access-requests/**', ['docs']),
  rule('POST', '/uploads', ATTACHMENT_HOLDERS),
  rule('GET', '/files', ['files']),
  rule('GET', '/files/:', ATTACHMENT_HOLDERS),
  rule('GET', '/files/:/children', ATTACHMENT_HOLDERS),
  rule('GET', '/files/:/download', ATTACHMENT_HOLDERS),
  rule('GET', '/files/:/preview', ATTACHMENT_HOLDERS),
  rule('GET', '/files/:/content', ATTACHMENT_HOLDERS),
  rule('*', '/files/**', ['files']),
  rule('GET', '/file-intelligence/extraction/:/**', ATTACHMENT_HOLDERS),
  rule('POST', '/file-intelligence/search', ['files']),
  rule('*', '/file-intelligence/**', ['files', 'projects']),
]

/** Express matches paths case-insensitively and ignores a trailing slash, so this must too. */
function apiPath(url: string): string {
  return url
    .split('?')[0]
    .toLowerCase()
    .replace(/^\/api\/v1/, '')
    .replace(/(.)\/+$/, '$1')
}

const LOOKUP_RULES = LOOKUPS.map((lookup) => ({ lookup, pattern: compile(lookup.path) }))

const isRead = (method: string) => method === 'GET' || method === 'HEAD' || method === 'OPTIONS'

function lookupFor(method: string, url: string): Lookup | undefined {
  if (!isRead(method)) return undefined
  const path = apiPath(url)
  return LOOKUP_RULES.find((r) => r.pattern.test(path))?.lookup
}

export function gateFor(method: string, url: string): Gate | undefined {
  const lookup = lookupFor(method, url)
  if (lookup) return lookup.open === 'staff' ? 'self' : lookup.open
  const verb = isRead(method) ? 'GET' : method
  const path = apiPath(url)
  return RULES.find((r) => (r.method === '*' || r.method === verb) && r.pattern.test(path))?.gate
}

/** Get-or-create of a project's chat id: a viewer needs it to read the chat. */
const READ_BY_POST = compile('/projects/:/chat/ensure')

export interface Grant {
  /** The built-in role the request runs as. */
  role: string
  /** Set when the answer must be cut down to what a picker needs. */
  lookup?: Lookup
}

/** What a custom-role request gets, or null when it must be refused. */
export function grantFor(access: ModuleAccess, method: string, url: string): Grant | null {
  const lookup = lookupFor(method, url)
  if (lookup) {
    const open = lookup.open === 'staff' ? undefined : grantedModule(access, lookup.open)
    if (lookup.open !== 'staff' && !open) return null
    const owner = grantedModule(access, lookup.fullWith)
    // The owning module's role decides, so another grant cannot widen the whole answer. Where the
    // owner only adds detail to someone else's route, the route's own module still decides.
    const ownsRoute = !!owner && (lookup.open === 'staff' || lookup.open.includes(owner))
    const key = ownsRoute ? owner : open
    const role = key ? MODULES[key].actsAs : CUSTOM_ROLE_BASE
    return owner ? { role } : { role, lookup }
  }
  const gate = gateFor(method, url)
  if (gate === 'self') return { role: CUSTOM_ROLE_BASE }
  if (!gate || gate === 'builtin') return null
  const reads = isRead(method) || READ_BY_POST.test(apiPath(url))
  const usable = reads ? gate : gate.filter((key) => access[key] === 'MANAGE')
  const key = grantedModule(access, usable)
  return key ? { role: MODULES[key].actsAs } : null
}

/** The role alone, for callers that only need to know whether a request passes. */
export const customRoleFor = (access: ModuleAccess, method: string, url: string) =>
  grantFor(access, method, url)?.role ?? null
