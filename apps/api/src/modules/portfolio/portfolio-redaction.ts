import { createHash } from 'node:crypto'

const ANONYMOUS_FALLBACK_NAME = 'Confidential client project'

const GENERIC_SUFFIXES = [
  'chrome extension',
  'browser extension',
  'extension',
  'mobile app',
  'web app',
  'app',
  'application',
  'ai chat bot',
  'ai chatbot',
  'chat bot',
  'chatbot',
  'bot',
  'ai',
  'gpt',
  'platform',
  'dashboard',
  'saas',
  'system',
  'portal',
  'website',
]

export function slugify(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 200)
}

export function anonymousDisplayName(anonymousName: string): string {
  return anonymousName.trim() || ANONYMOUS_FALLBACK_NAME
}

export function publicPortfolioSlug(entry: {
  id: string
  slug: string
  visibility: string
  anonymousName: string
}): string {
  if (entry.visibility !== 'ANONYMOUS') return entry.slug
  const base = slugify(entry.anonymousName) || 'client-project'
  const hash = createHash('sha256').update(entry.id).digest('hex').slice(0, 6)
  return `${base}-${hash}`
}

function stripGenericSuffixes(title: string): string {
  let current = title.trim()
  let changed = true
  while (changed) {
    changed = false
    for (const suffix of GENERIC_SUFFIXES) {
      const pattern = new RegExp(`[\\s\\-–(]+${suffix}\\)?$`, 'i')
      if (pattern.test(current)) {
        current = current.replace(pattern, '').trim()
        changed = true
      }
    }
  }
  return current
}

export function redactionTerms(title: string, accountName?: string | null): string[] {
  const terms = new Set<string>()
  const add = (value: string | null | undefined) => {
    const trimmed = value?.trim()
    if (trimmed && trimmed.length >= 3) terms.add(trimmed)
  }
  add(title)
  add(stripGenericSuffixes(title))
  add(title.replace(/\s*\(.*?\)\s*/g, ' ').trim())
  for (const inner of title.match(/\(([^)]+)\)/g) ?? []) add(inner.slice(1, -1))
  add(accountName)
  if (accountName) add(stripGenericSuffixes(accountName))
  return [...terms].sort((a, b) => b.length - a.length)
}

function escape(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function createRedactor(terms: string[], replacement: string) {
  if (terms.length === 0) return (value: string) => value
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])(?:${terms.map(escape).join('|')})(?![\\p{L}\\p{N}])`,
    'giu',
  )
  return (value: string) => value.replace(pattern, replacement)
}

export function redactDeep<T>(value: T, redact: (text: string) => string): T {
  if (typeof value === 'string') return redact(value) as T
  if (Array.isArray(value)) return value.map((item) => redactDeep(item, redact)) as T
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, child]) => [
        key,
        redactDeep(child, redact),
      ]),
    ) as T
  }
  return value
}
