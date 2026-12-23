import type { AccountFilterCondition } from '@agencyos/validation'
import { accountFilterListSchema } from '@agencyos/validation'

// Returns [] for absent or malformed `f` values so a bad URL never 500s the list
export function parseAccountFilters(raw: unknown): AccountFilterCondition[] {
  if (typeof raw !== 'string' || raw.length === 0) return []
  try {
    const standard = raw.replace(/-/g, '+').replace(/_/g, '/')
    const json = Buffer.from(standard, 'base64').toString('utf8')
    const parsed = JSON.parse(json)
    const result = accountFilterListSchema.safeParse(parsed)
    return result.success ? result.data : []
  } catch {
    return []
  }
}

function asArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((v): v is string => typeof v === 'string')
  if (typeof value === 'string' && value.length > 0) return [value]
  return []
}

function toDate(value: unknown): Date | null {
  if (typeof value !== 'string' || value.length === 0) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

function dateRangeBounds(value: unknown): { from: Date | null; to: Date | null } {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const v = value as { from?: unknown; to?: unknown }
    return { from: toDate(v.from), to: toDate(v.to) }
  }
  return { from: null, to: null }
}

function numberRangeBounds(value: unknown): { from: number | null; to: number | null } {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const v = value as { from?: unknown; to?: unknown }
    return {
      from: typeof v.from === 'number' && Number.isFinite(v.from) ? v.from : null,
      to: typeof v.to === 'number' && Number.isFinite(v.to) ? v.to : null,
    }
  }
  return { from: null, to: null }
}

// UTC bounds: server timezone may differ from the UTC storage/display convention
function dateOnlyRange(value: unknown): { gte: Date; lte: Date } | null {
  const d = toDate(value)
  if (!d) return null
  const start = new Date(d)
  start.setUTCHours(0, 0, 0, 0)
  const end = new Date(d)
  end.setUTCHours(23, 59, 59, 999)
  return { gte: start, lte: end }
}

interface BuildContext {
  currentUserId: string
}

// Legacy rows may hold "" instead of NULL, so is_empty/is_not_empty must cover both
function nullableTextEmpty(col: string) {
  return { OR: [{ [col]: null }, { [col]: '' }] }
}
function nullableTextNotEmpty(col: string) {
  return { AND: [{ [col]: { not: null } }, { [col]: { not: '' } }] }
}

// Returns null for incomplete conditions; they are skipped until the user fills them in
function conditionToWhere(
  c: AccountFilterCondition,
  ctx: BuildContext,
): Record<string, unknown> | null {
  switch (c.field) {
    case 'direction':
      // direction is enum-like, not free text — NULL is the only "empty".
      if (c.op === 'is_empty') return { direction: null }
      if (c.op === 'is_not_empty') return { direction: { not: null } }
      if (c.op === 'is' && typeof c.value === 'string') return { direction: c.value }
      if (c.op === 'is_not' && typeof c.value === 'string') return { direction: { not: c.value } }
      return null

    case 'source': {
      if (c.op === 'is_empty') return nullableTextEmpty('source')
      if (c.op === 'is_not_empty') return nullableTextNotEmpty('source')
      const arr = asArray(c.value)
      if (arr.length === 0) return null
      if (c.op === 'is_any_of') return { source: { in: arr } }
      if (c.op === 'is_not') return { source: { notIn: arr } }
      return null
    }

    case 'status': {
      const arr = asArray(c.value)
      if (arr.length === 0) return null
      if (c.op === 'is_any_of') return { status: { in: arr } }
      if (c.op === 'is_not') return { status: { notIn: arr } }
      return null
    }

    case 'owner': {
      if (c.op === 'is_empty') return { primaryOwnerId: null }
      if (c.op === 'is_not_empty') return { primaryOwnerId: { not: null } }
      const raw = asArray(c.value)
      if (raw.length === 0) return null
      const ids = raw.map((v) => (v === 'me' ? ctx.currentUserId : v))
      if (c.op === 'is_any_of') return { primaryOwnerId: { in: ids } }
      return null
    }

    case 'tag': {
      if (c.op === 'is_empty') return { tags: { none: {} } }
      if (c.op === 'is_not_empty') return { tags: { some: {} } }
      const arr = asArray(c.value)
      if (arr.length === 0) return null
      if (c.op === 'is_any_of') return { tags: { some: { tagId: { in: arr } } } }
      if (c.op === 'is_not') return { tags: { none: { tagId: { in: arr } } } }
      return null
    }

    case 'country': {
      if (c.op === 'is_empty') return nullableTextEmpty('country')
      if (c.op === 'is_not_empty') return nullableTextNotEmpty('country')
      const arr = asArray(c.value)
      if (arr.length === 0) return null
      if (c.op === 'is_any_of') return { country: { in: arr } }
      if (c.op === 'is_not') return { country: { notIn: arr } }
      return null
    }

    case 'platforms': {
      if (c.op === 'is_empty') return { platforms: { isEmpty: true } }
      if (c.op === 'is_not_empty') return { platforms: { isEmpty: false } }
      const arr = asArray(c.value)
      if (arr.length === 0) return null
      if (c.op === 'is_any_of') return { platforms: { hasSome: arr } }
      if (c.op === 'is_not') return { NOT: { platforms: { hasSome: arr } } }
      return null
    }

    case 'salesChannel': {
      if (c.op === 'is_empty') return { salesChannelId: null }
      if (c.op === 'is_not_empty') return { salesChannelId: { not: null } }
      const arr = asArray(c.value)
      if (arr.length === 0) return null
      if (c.op === 'is_any_of') return { salesChannelId: { in: arr } }
      return null
    }

    case 'estimatedValue': {
      if (c.op === 'is_empty') return { estimatedValue: null }
      if (c.op === 'is_not_empty') return { estimatedValue: { not: null } }
      if (c.op === 'between') {
        // Both bounds required; a one-sided range would apply a filter the user expects cleared
        const { from, to } = numberRangeBounds(c.value)
        if (from == null || to == null) return null
        return { estimatedValue: { gte: from, lte: to } }
      }
      if (typeof c.value !== 'number' || !Number.isFinite(c.value)) return null
      if (c.op === 'eq') return { estimatedValue: c.value }
      if (c.op === 'neq') return { estimatedValue: { not: c.value } }
      if (c.op === 'gt') return { estimatedValue: { gt: c.value } }
      if (c.op === 'lt') return { estimatedValue: { lt: c.value } }
      return null
    }

    case 'lostReason': {
      if (c.op === 'is_empty') return { lostReason: null }
      if (c.op === 'is_not_empty') return { lostReason: { not: null } }
      const arr = asArray(c.value)
      if (arr.length === 0) return null
      if (c.op === 'is_any_of') return { lostReason: { in: arr } }
      return null
    }

    case 'lostNote':
    case 'email':
    case 'phone': {
      const col = c.field
      if (c.op === 'is_empty') return nullableTextEmpty(col)
      if (c.op === 'is_not_empty') return nullableTextNotEmpty(col)
      if (c.op === 'contains' && typeof c.value === 'string' && c.value.length > 0)
        return { [col]: { contains: c.value, mode: 'insensitive' } }
      return null
    }

    case 'contactedAt':
    case 'lastContactDate':
    case 'nextStepDueAt':
    case 'createdAt':
    case 'updatedAt': {
      const col = c.field
      if (c.op === 'is_empty') return { [col]: null }
      if (c.op === 'is_not_empty') return { [col]: { not: null } }
      if (c.op === 'on') {
        const range = dateOnlyRange(c.value)
        return range ? { [col]: range } : null
      }
      if (c.op === 'before') {
        const d = toDate(c.value)
        return d ? { [col]: { lt: d } } : null
      }
      if (c.op === 'after') {
        const d = toDate(c.value)
        return d ? { [col]: { gt: d } } : null
      }
      if (c.op === 'between') {
        const { from, to } = dateRangeBounds(c.value)
        if (!from || !to) return null
        return { [col]: { gte: from, lte: to } }
      }
      return null
    }

    case 'createdBy': {
      const arr = asArray(c.value).map((v) => (v === 'me' ? ctx.currentUserId : v))
      if (arr.length === 0) return null
      if (c.op === 'is_any_of') return { createdById: { in: arr } }
      return null
    }

    case 'hasNextStep':
      if (c.op === 'is_true')
        return { AND: [nullableTextNotEmpty('nextStep'), { nextStepDueAt: { not: null } }] }
      if (c.op === 'is_false')
        return { OR: [nullableTextEmpty('nextStep'), { nextStepDueAt: null }] }
      return null

    case 'hasOpenProject':
      if (c.op === 'is_true')
        return {
          projects: {
            some: { deletedAt: null, status: { in: ['IN_PROGRESS', 'PENDING', 'REVIEW'] } },
          },
        }
      if (c.op === 'is_false')
        return {
          projects: {
            none: { deletedAt: null, status: { in: ['IN_PROGRESS', 'PENDING', 'REVIEW'] } },
          },
        }
      return null

    default:
      return null
  }
}

export function conditionsToWhere(
  conditions: AccountFilterCondition[],
  ctx: BuildContext,
): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = []
  for (const c of conditions) {
    const w = conditionToWhere(c, ctx)
    if (w) out.push(w)
  }
  return out
}
