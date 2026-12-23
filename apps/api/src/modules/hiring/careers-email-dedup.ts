export interface CareersEmailDedupRow {
  messageId: string
  senderEmail: string
  subject: string
  receivedAt: string
  cvFileName: string
  cvSize: number
}

interface CareersEmailRowGroup<T> {
  canonical: T
  duplicateMessageIds: string[]
}

function normalizeText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ')
}

export function normalizeCareersEmailSubject(value: string): string {
  return normalizeText(value).replace(/^(?:(?:re|fw|fwd)\s*:\s*)+/, '')
}

function cvSignature(row: CareersEmailDedupRow): string {
  return `${normalizeText(row.cvFileName)}\u0000${row.cvSize}`
}

export function careersEmailRowsMatch(
  first: CareersEmailDedupRow,
  second: CareersEmailDedupRow,
): boolean {
  const matches = [
    normalizeText(first.senderEmail) === normalizeText(second.senderEmail),
    normalizeCareersEmailSubject(first.subject) === normalizeCareersEmailSubject(second.subject),
    cvSignature(first) === cvSignature(second),
  ]
  return matches.filter(Boolean).length >= 2
}

export function groupCareersEmailRows<T extends CareersEmailDedupRow>(
  rows: T[],
): CareersEmailRowGroup<T>[] {
  const remaining = [...rows].sort(
    (first, second) =>
      second.receivedAt.localeCompare(first.receivedAt) ||
      second.messageId.localeCompare(first.messageId),
  )
  const groups: CareersEmailRowGroup<T>[] = []

  while (remaining.length > 0) {
    const canonical = remaining.shift()!
    const duplicateMessageIds: string[] = []
    const distinct: T[] = []
    for (const row of remaining) {
      if (careersEmailRowsMatch(canonical, row)) duplicateMessageIds.push(row.messageId)
      else distinct.push(row)
    }
    groups.push({ canonical, duplicateMessageIds })
    remaining.splice(0, remaining.length, ...distinct)
  }

  return groups
}
