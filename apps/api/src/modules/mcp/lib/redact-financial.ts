const FINANCIAL_REDACT_KEYS = [
  'budget',
  'budgetType',
  'estimatedValue',
  'budgetHours',
  'realDeadline',
  'internalDeadline',
  // Client-acquisition source (Fiverr/Upwork/WhatsApp/etc.) — need-to-know, hidden from Ghazi.
  'platform',
] as const

const FINANCIAL_REDACT_KEY_SET = new Set<string>(FINANCIAL_REDACT_KEYS)

export function redactFinancial<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => redactFinancial(item)) as T
  if (value instanceof Date) return new Date(value.getTime()) as T
  if (!value || typeof value !== 'object') return value

  const proto = Object.getPrototypeOf(value)
  if (proto !== Object.prototype && proto !== null) return value

  const out: Record<string, unknown> = {}
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (!FINANCIAL_REDACT_KEY_SET.has(key)) out[key] = redactFinancial(item)
  }
  return out as T
}
