import type { AccountStatus, LeadDirection, StalenessBucket, TouchKind } from '@agencyos/types'

const INBOUND_SOURCES = new Set(['UPWORK', 'FIVERR', 'WEBSITE', 'REFERRAL'])
const OUTBOUND_SOURCES = new Set(['LINKEDIN', 'DIRECT'])

export function inferDirection(source: string | null | undefined): LeadDirection | null {
  if (!source) return null
  const upper = source.toUpperCase()
  if (INBOUND_SOURCES.has(upper)) return 'INBOUND'
  if (OUTBOUND_SOURCES.has(upper)) return 'OUTBOUND'
  return null
}

const MS_PER_DAY = 24 * 60 * 60 * 1000

export function computeStalenessBucket(
  lastContactDate: Date | null | undefined,
  now: Date = new Date(),
): StalenessBucket {
  if (!lastContactDate) return 'never'
  const ageDays = (now.getTime() - lastContactDate.getTime()) / MS_PER_DAY
  if (ageDays < 7) return 'fresh'
  if (ageDays <= 14) return 'warm'
  return 'stale'
}

const ADVANCING_KINDS = new Set<TouchKind>(['EMAIL', 'CALL', 'LINKEDIN_MSG', 'MEETING'])

export function shouldAutoAdvanceFromInquiry(status: AccountStatus, kind: TouchKind): boolean {
  return status === 'INQUIRY' && ADVANCING_KINDS.has(kind)
}
