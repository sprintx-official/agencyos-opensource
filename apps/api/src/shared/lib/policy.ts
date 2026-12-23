import {
  DEFAULT_POLICY,
  policyUpdateSchema,
  zonedParts,
  type Policy,
  type PolicyVersion,
  resolvePolicy,
} from '@agencyos/validation'
import { prisma } from './prisma'
import { logger } from './logger'

// Other API instances pick up a change within this interval.
const REFRESH_MS = 30_000

let versions: PolicyVersion[] = []
let issued = 0
let applied = 0

export function basePolicy(): Policy {
  return {
    ...DEFAULT_POLICY,
    // Installs that switched leave years through the environment keep that until an admin edits it.
    leaveYearBasis: process.env.LEAVE_ANNIVERSARY_ENABLED === 'true' ? 'ANNIVERSARY' : 'CALENDAR',
  }
}

/** Rules in force on a company calendar date. */
export function policyOn(date: string | Date): Policy {
  const day = typeof date === 'string' ? date : date.toISOString().slice(0, 10)
  return resolvePolicy(basePolicy(), versions, day)
}

/** Rules in force at an instant. Each change is dated in the time zone that preceded it. */
function policyAt(at: Date): Policy {
  return versions.reduce<Policy>(
    (policy, version) =>
      version.effectiveFrom <= zonedParts(at, policy.timezone).date
        ? { ...policy, ...version.changes }
        : policy,
    basePolicy(),
  )
}

export const currentPolicy = () => policyAt(new Date())

export const companyParts = (at: Date) => zonedParts(at, policyAt(at).timezone)

export function setPolicyVersions(next: PolicyVersion[]): void {
  versions = next
}

export function toPolicyVersion(row: { effectiveFrom: Date; changes: unknown }): PolicyVersion {
  const effectiveFrom = row.effectiveFrom.toISOString().slice(0, 10)
  const parsed = policyUpdateSchema.shape.changes.safeParse(row.changes)
  if (!parsed.success) {
    logger.error({ effectiveFrom, issues: parsed.error.issues }, 'ignoring invalid policy version')
  }
  return { effectiveFrom, changes: parsed.success ? parsed.data : {} }
}

export async function loadPolicy(): Promise<void> {
  const ticket = ++issued
  const rows = await prisma.policyVersion.findMany({
    where: { cancelledAt: null },
    orderBy: [{ effectiveFrom: 'asc' }, { createdAt: 'asc' }],
  })
  // A slow, older read must not replace a newer one.
  if (ticket < applied) return
  applied = ticket
  versions = rows.map(toPolicyVersion)
}

export async function startPolicyRefresh(): Promise<void> {
  await loadPolicy()
  setInterval(() => {
    loadPolicy().catch((err) => logger.error({ err }, 'policy refresh failed'))
  }, REFRESH_MS).unref()
}
