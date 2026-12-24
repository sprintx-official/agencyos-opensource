import type { TeamRole } from './user'

/*
 * The one list of modules a custom access role can open. The API gate, sockets, MCP, sidebar,
 * command palette, route guards and the admin page all derive from it.
 * See docs/decisions/007-custom-access-roles.md.
 */

export type AccessLevel = 'VIEW' | 'MANAGE'

interface ModuleDefinition {
  label: string
  group: 'Work' | 'Sales' | 'People'
  description: string
  /** Inside this module a custom role behaves like this built-in role, never more. */
  actsAs: Exclude<TeamRole, 'OWNER'>
  /** Web paths, each covering its subpaths. */
  paths: readonly string[]
}

const define = <K extends string>(modules: Record<K, ModuleDefinition>) => modules

export const MODULES = define({
  dashboard: {
    label: 'Dashboard',
    group: 'Work',
    description: 'Overview of their own projects and teams',
    actsAs: 'BUILDER',
    paths: ['/'],
  },
  projects: {
    label: 'Projects',
    group: 'Work',
    description: 'Projects they are a member of, with deliverables, credentials and repositories',
    actsAs: 'BUILDER',
    paths: ['/projects'],
  },
  tasks: {
    label: 'Tasks',
    group: 'Work',
    description: 'Tasks on their projects',
    actsAs: 'BUILDER',
    paths: ['/tasks'],
  },
  blockers: {
    label: 'Blockers',
    group: 'Work',
    description: 'Blockers on their projects',
    actsAs: 'BUILDER',
    paths: ['/blockers'],
  },
  conversations: {
    label: 'Conversations',
    group: 'Work',
    description: 'Channels, direct messages, project chat and calls',
    actsAs: 'BUILDER',
    paths: ['/conversations', '/calls'],
  },
  meetings: {
    label: 'Meetings',
    group: 'Work',
    description: 'Meetings and recordings open to them',
    actsAs: 'BUILDER',
    paths: ['/meetings'],
  },
  calendar: {
    label: 'Calendar',
    group: 'Work',
    description: 'Their calendar',
    actsAs: 'BUILDER',
    paths: ['/calendar'],
  },
  files: {
    label: 'Files',
    group: 'Work',
    description: 'Files shared with them',
    actsAs: 'BUILDER',
    paths: ['/files'],
  },
  docs: {
    label: 'Documents',
    group: 'Work',
    description: 'Documents shared with them',
    actsAs: 'BUILDER',
    paths: ['/docs'],
  },
  activity: {
    label: 'Activity',
    group: 'Work',
    description: 'Activity log for their projects',
    actsAs: 'BUILDER',
    paths: ['/activity'],
  },
  accounts: {
    label: 'Accounts',
    group: 'Sales',
    description: 'Client accounts and contacts, as a business developer sees them',
    actsAs: 'BD',
    paths: ['/accounts'],
  },
  opportunities: {
    label: 'Opportunities',
    group: 'Sales',
    description: 'Sales pipeline, as a business developer sees it',
    actsAs: 'BD',
    paths: ['/opportunities'],
  },
  salesChannels: {
    label: 'Sales Channels',
    group: 'Sales',
    description: 'Channels and sales analytics, including amounts',
    actsAs: 'BD',
    paths: ['/sales-channels', '/fiverr-dashboard'],
  },
  portfolio: {
    label: 'Portfolio',
    group: 'Sales',
    description: 'Case studies',
    actsAs: 'BD',
    paths: ['/portfolio'],
  },
  importChat: {
    label: 'Import Chat',
    group: 'Sales',
    description: 'Import client conversations',
    actsAs: 'BD',
    paths: ['/import'],
  },
  attendance: {
    label: 'My attendance & leave',
    group: 'People',
    description: 'Check in and out, request leave, log hours',
    actsAs: 'BUILDER',
    paths: ['/attendance'],
  },
  teamAttendance: {
    label: 'Team attendance',
    group: 'People',
    description: "Everyone's attendance, shifts and holidays, as HR sees them",
    actsAs: 'HR',
    paths: ['/attendance'],
  },
  leave: {
    label: 'Leave administration',
    group: 'People',
    description: "Approve and allocate everyone's leave. Includes reading the employee list",
    actsAs: 'HR',
    paths: ['/leaves-admin'],
  },
  employees: {
    label: 'Employees',
    group: 'People',
    description: 'Employee records and work status',
    actsAs: 'HR',
    paths: ['/employees'],
  },
  assets: {
    label: 'Assets',
    group: 'People',
    description: 'Company assets and who holds them',
    actsAs: 'HR',
    paths: ['/asset-management'],
  },
  hiring: {
    label: 'Hiring',
    group: 'People',
    description: 'Positions, candidates and interviews',
    actsAs: 'HR',
    paths: ['/hiring'],
  },
})

export type ModuleKey = keyof typeof MODULES

export const MODULE_KEYS = Object.keys(MODULES) as ModuleKey[]

export type ModuleAccess = Partial<Record<ModuleKey, AccessLevel>>

/** The stored role of everyone who has a custom role: the least privileged staff role. */
export const CUSTOM_ROLE_BASE: TeamRole = 'BUILDER'

/** Open to every signed-in team member, custom role or not. */
export const ALWAYS_OPEN_PATHS = ['/settings', '/privacy'] as const

const covers = (base: string, path: string) =>
  base === '/' ? path === '/' : path === base || path.startsWith(`${base}/`)

/** Modules that own a web path. Empty means no custom role can open it. */
export function modulesForPath(path: string): ModuleKey[] {
  const pathname = path
    .split('?')[0]
    .toLowerCase()
    .replace(/(.)\/+$/, '$1')
  return MODULE_KEYS.filter((key) => MODULES[key].paths.some((base) => covers(base, pathname)))
}

/** The module a custom role is using on this path: the strongest one it was granted. */
export function grantedModule(access: ModuleAccess, keys: readonly ModuleKey[]) {
  const granted = keys.filter((key) => access[key])
  return granted.find((key) => MODULES[key].actsAs !== CUSTOM_ROLE_BASE) ?? granted[0]
}

export function canOpenPath(access: ModuleAccess, path: string): boolean {
  if (ALWAYS_OPEN_PATHS.some((base) => covers(base, path))) return true
  return grantedModule(access, modulesForPath(path)) !== undefined
}

export interface AccessRoleSummary {
  id: string
  name: string
  modules: ModuleAccess
}

export interface AccessRole extends AccessRoleSummary {
  members: { id: string; firstName: string; lastName: string; email: string }[]
  pendingInvites: number
  createdAt: string
  updatedAt: string
}

export type AccessRoleAction = 'CREATED' | 'UPDATED' | 'DELETED' | 'ASSIGNED'

export interface AccessRoleEvent {
  id: string
  action: AccessRoleAction
  summary: string
  actorName: string
  createdAt: string
}
