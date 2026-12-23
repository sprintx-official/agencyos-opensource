import type { Prisma } from '@prisma/client'
import type { AccountStatus } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { bdWhereClause } from './accounts.service'

const AGENCYOS_URL_RE = /\/accounts\/([0-9a-f-]{36})/i
const UPWORK_JOB_RE = /upwork\.com\/[^?]*?(_~?[0-9a-zA-Z]+|applicants\/(\d+))/i

type ResolveMatchReason =
  | 'exact_name'
  | 'fuzzy_name'
  | 'email'
  | 'phone'
  | 'agencyos_url'
  | 'upwork_url'
  | 'handle'

export interface ResolveAccountMatch {
  id: string
  name: string
  status: AccountStatus
  salesChannel: { id: string; name: string } | null
  country: string | null
  lastContactedAt: string | null
  matchReason: ResolveMatchReason
}

export async function searchForResolve(params: {
  query: string
  userId: string
  role: string
  limit: number
}): Promise<ResolveAccountMatch[]> {
  const { query, userId, role, limit } = params
  const trimmed = query.trim()
  if (!trimmed) return []

  const baseWhere = bdWhereClause(userId, role)
  const select = {
    id: true,
    name: true,
    status: true,
    country: true,
    lastContactDate: true,
    salesChannel: { select: { id: true, name: true } },
  } as const

  const toMatch = (
    a: Prisma.AccountGetPayload<{ select: typeof select }>,
    reason: ResolveMatchReason,
  ): ResolveAccountMatch => ({
    id: a.id,
    name: a.name,
    status: a.status,
    salesChannel: a.salesChannel,
    country: a.country,
    lastContactedAt: a.lastContactDate?.toISOString() ?? null,
    matchReason: reason,
  })

  // 1. AgencyOS URL
  const agencyMatch = trimmed.match(AGENCYOS_URL_RE)
  if (agencyMatch) {
    const id = agencyMatch[1]
    const a = await prisma.account.findFirst({
      where: { ...baseWhere, id, deletedAt: null },
      select,
    })
    return a ? [toMatch(a, 'agencyos_url')] : []
  }

  // 2. Upwork client URL → look up via brief sourceUrl
  const upworkMatch = trimmed.match(UPWORK_JOB_RE)
  if (upworkMatch) {
    const fragment = upworkMatch[1]
    const brief = await prisma.brief.findFirst({
      where: { sourceUrl: { contains: fragment } },
      select: { conversation: { select: { accountId: true } } },
    })
    const accountId = brief?.conversation?.accountId
    if (!accountId) return []
    const a = await prisma.account.findFirst({
      where: { ...baseWhere, id: accountId, deletedAt: null },
      select,
    })
    return a ? [toMatch(a, 'upwork_url')] : []
  }

  // 3. Free text → name (exact then fuzzy), email, phone, handle
  const isEmail = trimmed.includes('@')
  const isPhone = /^[+\d][\d\s\-()]{5,}$/.test(trimmed)

  const matches: ResolveAccountMatch[] = []
  const seen = new Set<string>()
  const push = (
    a: Prisma.AccountGetPayload<{ select: typeof select }>,
    reason: ResolveMatchReason,
  ) => {
    if (seen.has(a.id)) return
    seen.add(a.id)
    matches.push(toMatch(a, reason))
  }

  if (isEmail) {
    const found = await prisma.account.findMany({
      where: { ...baseWhere, deletedAt: null, email: { equals: trimmed, mode: 'insensitive' } },
      select,
      take: limit,
      orderBy: { lastContactDate: 'desc' },
    })
    found.forEach((a: Prisma.AccountGetPayload<{ select: typeof select }>) => push(a, 'email'))
  }

  if (isPhone) {
    const found = await prisma.account.findMany({
      where: {
        ...baseWhere,
        deletedAt: null,
        phone: { contains: trimmed.replace(/\s|-|\(|\)/g, '') },
      },
      select,
      take: limit,
      orderBy: { lastContactDate: 'desc' },
    })
    found.forEach((a: Prisma.AccountGetPayload<{ select: typeof select }>) => push(a, 'phone'))
  }

  // Exact name (case-insensitive) first
  if (matches.length < limit) {
    const exact = await prisma.account.findMany({
      where: { ...baseWhere, deletedAt: null, name: { equals: trimmed, mode: 'insensitive' } },
      select,
      take: limit - matches.length,
      orderBy: { lastContactDate: 'desc' },
    })
    exact.forEach((a: Prisma.AccountGetPayload<{ select: typeof select }>) => push(a, 'exact_name'))
  }

  // Fuzzy contains
  if (matches.length < limit) {
    const fuzzy = await prisma.account.findMany({
      where: { ...baseWhere, deletedAt: null, name: { contains: trimmed, mode: 'insensitive' } },
      select,
      take: limit - matches.length,
      orderBy: { lastContactDate: 'desc' },
    })
    fuzzy.forEach((a: Prisma.AccountGetPayload<{ select: typeof select }>) => push(a, 'fuzzy_name'))
  }

  // accountHandle on conversations (Upwork display names)
  if (matches.length < limit) {
    const handles = await prisma.conversation.findMany({
      where: {
        accountHandle: { contains: trimmed, mode: 'insensitive' },
        accountId: { not: null },
        account: { ...baseWhere, deletedAt: null },
      },
      select: {
        account: { select },
      },
      take: limit - matches.length,
      distinct: ['accountId'],
    })
    handles.forEach(
      (c: { account: Prisma.AccountGetPayload<{ select: typeof select }> | null }) => {
        if (c.account) push(c.account, 'handle')
      },
    )
  }

  return matches.slice(0, limit)
}
