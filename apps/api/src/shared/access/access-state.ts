import { MODULES, type AccessRoleSummary, type ModuleAccess, type ModuleKey } from '@agencyos/types'
import { prisma } from '../lib/prisma'
import { logger } from '../lib/logger'

/*
 * Current role of every account, held in memory so a change applies to the next request without a
 * query per request. Reloaded on every change here, and on a timer for other API instances.
 */

const REFRESH_MS = 30_000

export interface AccessState {
  role: string
  accessRole: AccessRoleSummary | null
}

let states = new Map<string, AccessState>()
let issued = 0
let applied = 0

export const accessStateOf = (userId: string): AccessState | undefined => states.get(userId)

export function setAccessStates(next: Map<string, AccessState>): void {
  states = next
}

export function toModuleAccess(value: unknown): ModuleAccess {
  const access: ModuleAccess = {}
  if (!value || typeof value !== 'object') return access
  for (const [key, level] of Object.entries(value)) {
    if (Object.hasOwn(MODULES, key) && (level === 'VIEW' || level === 'MANAGE')) {
      access[key as ModuleKey] = level
    }
  }
  return access
}

/** False only when a custom role does not grant any of these modules at this level. */
export function mayUse(userId: string, modules: readonly ModuleKey[], write = false): boolean {
  const access = states.get(userId)?.accessRole?.modules
  if (!access) return true
  return modules.some((key) => (write ? access[key] === 'MANAGE' : !!access[key]))
}

export async function loadAccess(): Promise<void> {
  const ticket = ++issued
  const users = await prisma.user.findMany({
    select: {
      id: true,
      role: true,
      accessRole: { select: { id: true, name: true, modules: true } },
    },
  })
  // A slow, older read must not replace a newer one.
  if (ticket < applied) return
  applied = ticket
  type Row = {
    id: string
    role: string
    accessRole: { id: string; name: string; modules: unknown } | null
  }
  states = new Map<string, AccessState>(
    users.map((user: Row) => [
      user.id,
      {
        role: user.role,
        accessRole:
          user.accessRole && user.role !== 'CLIENT'
            ? { ...user.accessRole, modules: toModuleAccess(user.accessRole.modules) }
            : null,
      },
    ]),
  )
}

export async function startAccessRefresh(): Promise<void> {
  await loadAccess()
  setInterval(() => {
    loadAccess().catch((err) => logger.error({ err }, 'access refresh failed'))
  }, REFRESH_MS).unref()
}

/** For services that re-read the stored role: a custom role granting `module` counts as it acts. */
export function effectiveRole<R extends string>(userId: string, stored: R, module: ModuleKey) {
  return mayUse(userId, [module]) && states.get(userId)?.accessRole
    ? (MODULES[module].actsAs as R)
    : stored
}
