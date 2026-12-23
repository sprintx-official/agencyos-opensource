import { AGENCY_NAME } from '@/shared/lib/agency'
const SCAN_LINES = 50
const SKIP_WORDS = new Set(['PROMOTED', 'Me', 'Profile', 'Image', 'Learn', 'more', 'Owner'])
const DATE_RE = /^\d{1,2}\s+[A-Za-z]{3}(?:\s+\d{4})?,?\s+\d{1,2}:\d{2}$/
const NAME_RE = /^[a-zA-Z][\w]{2,}$/

function looksLikeHandle(text: string): boolean {
  return (
    NAME_RE.test(text) &&
    !SKIP_WORDS.has(text) &&
    text !== AGENCY_NAME &&
    !text.includes(`from ${AGENCY_NAME}`) &&
    !DATE_RE.test(text)
  )
}

function isClientHandle(name: string, lines: string[], from: number, span: number): boolean {
  const after = lines.slice(from, from + span).map((l) => l.trim())
  const isOwner = after.includes('Me')
  const isAgencySeller = after.includes('Owner') && after.includes(name)
  const isTeam = after.some((l) => l.includes(`from ${AGENCY_NAME}`))
  return !isOwner && !isTeam && !isAgencySeller
}

export function extractHandle(text: string): string | null {
  const lines = text.split('\n')
  const scanned = Math.min(lines.length, SCAN_LINES)

  for (const line of lines.slice(0, scanned)) {
    const atMatch = line.trim().match(/^@(\w{3,})$/)
    if (atMatch) return atMatch[1]
  }

  for (let i = 0; i < scanned && i + 1 < lines.length; i++) {
    if (!/^[A-Z]$/.test(lines[i].trim())) continue
    const next = lines[i + 1].trim()
    if (looksLikeHandle(next) && isClientHandle(next, lines, i + 2, 3)) return next
  }

  for (let i = 0; i < scanned; i++) {
    const trimmed = lines[i].trim()
    if (looksLikeHandle(trimmed) && isClientHandle(trimmed, lines, i + 1, 3)) return trimmed
  }

  return null
}
