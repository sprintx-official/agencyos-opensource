import type { TeamMemberOption } from './types'

const FUZZY_MATCH_THRESHOLD = 0.8

export function normalizeName(raw: string): string {
  return raw
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const curr: number[] = [i]
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost)
    }
    prev = curr
  }
  return prev[b.length]
}

function similarity(a: string, b: string): number {
  const max = Math.max(a.length, b.length)
  if (max === 0) return 1
  return 1 - levenshtein(a, b) / max
}

function nameMatchScore(senderName: string, memberName: string): number {
  const a = normalizeName(senderName)
  const b = normalizeName(memberName)
  if (!a || !b) return 0
  if (a === b) return 1
  const aTokens = a.split(' ')
  const bTokens = b.split(' ')
  const forward =
    aTokens.reduce((sum, t) => sum + Math.max(...bTokens.map((u) => similarity(t, u))), 0) /
    aTokens.length
  const backward =
    bTokens.reduce((sum, u) => sum + Math.max(...aTokens.map((t) => similarity(t, u))), 0) /
    bTokens.length
  // min() keeps a subset match (e.g. first name only) from scoring like a full match.
  return Math.min(forward, backward)
}

export function findBestTeamMember(
  senderName: string,
  members: TeamMemberOption[],
): TeamMemberOption | null {
  let best: TeamMemberOption | null = null
  let bestScore = 0
  for (const member of members) {
    const score = nameMatchScore(senderName, `${member.firstName} ${member.lastName}`)
    if (score > bestScore) {
      bestScore = score
      best = member
    }
  }
  return bestScore >= FUZZY_MATCH_THRESHOLD ? best : null
}
