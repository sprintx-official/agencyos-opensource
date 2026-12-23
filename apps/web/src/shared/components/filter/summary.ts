import type { FieldConfig, FieldOption, FilterCondition, LookupMap } from './types'

export function summariseCondition<F extends string, O extends string>(
  c: FilterCondition<F, O>,
  fieldByKey: Record<F, FieldConfig<F, O>>,
  lookups: LookupMap,
  operatorLabels: Record<string, string>,
): string {
  const cfg = fieldByKey[c.field]
  if (!cfg) return c.field
  const label = cfg.label
  const opLabel = operatorLabels[c.op] ?? c.op

  if (c.op === 'is_empty' || c.op === 'is_not_empty' || c.op === 'is_true' || c.op === 'is_false') {
    return `${label} ${opLabel}`
  }

  const v = c.value
  if (v === undefined || v === null || v === '') return `${label} ${opLabel} …`

  if (Array.isArray(v)) {
    if (v.length === 0) return `${label} ${opLabel} …`
    const labels = v.map((id) => labelForValue(c.field, String(id), cfg.options, lookups))
    const head = labels.slice(0, 2).join(', ')
    const more = v.length > 2 ? ` +${v.length - 2}` : ''
    return `${label} ${opLabel} ${head}${more}`
  }

  if (typeof v === 'object' && v !== null && ('from' in v || 'to' in v)) {
    const range = v as { from?: unknown; to?: unknown }
    const from = range.from != null ? formatScalar(range.from) : '…'
    const to = range.to != null ? formatScalar(range.to) : '…'
    // Flag one-sided ranges — most backends reject them, so the pill must
    // signal "not active yet" instead of looking like a normal filter.
    const incomplete = range.from == null || range.to == null
    return `${label} ${opLabel} ${from} – ${to}${incomplete ? ' (incomplete)' : ''}`
  }

  if (typeof v === 'string') {
    return `${label} ${opLabel} ${labelForValue(c.field, v, cfg.options, lookups)}`
  }

  return `${label} ${opLabel} ${formatScalar(v)}`
}

function formatScalar(v: unknown): string {
  if (typeof v === 'string') {
    if (/^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10)
    return v
  }
  if (typeof v === 'number') return v.toLocaleString()
  return String(v)
}

function labelForValue(
  field: string,
  id: string,
  options: FieldOption[] | undefined,
  lookups: LookupMap,
): string {
  const fieldLookup = lookups[field]
  const hit = fieldLookup?.get(id)
  if (hit) return hit
  if (options) {
    const match = options.find((o) => o.value === id)
    if (match) return match.label
  }
  return id
}
