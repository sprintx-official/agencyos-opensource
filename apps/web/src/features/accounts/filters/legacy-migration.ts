import type { AccountFilterCondition } from '@agencyos/validation'
import type { LegacyMigrationResult } from '@/shared/components/filter'

let counter = 0
function nextId(): string {
  return `m${++counter}`
}

// Keeps old bookmarks working: converts legacy chip params to conditions on first mount.
export function migrateLegacyAccountParams(
  params: URLSearchParams,
): LegacyMigrationResult<AccountFilterCondition> {
  const conditions: AccountFilterCondition[] = []
  const consumed: string[] = []

  const direction = params.get('direction')
  if (direction === 'INBOUND' || direction === 'OUTBOUND') {
    conditions.push({ id: nextId(), field: 'direction', op: 'is', value: direction })
    consumed.push('direction')
  }

  const source = params.get('source')
  if (source) {
    const arr = source.split(',').filter(Boolean)
    if (arr.length > 0)
      conditions.push({ id: nextId(), field: 'source', op: 'is_any_of', value: arr })
    consumed.push('source')
  }

  const status = params.get('status')
  if (status) {
    const arr = status.split(',').filter(Boolean)
    if (arr.length > 0)
      conditions.push({ id: nextId(), field: 'status', op: 'is_any_of', value: arr })
    consumed.push('status')
  }

  const tag = params.get('tag')
  if (tag) {
    conditions.push({ id: nextId(), field: 'tag', op: 'is_any_of', value: [tag] })
    consumed.push('tag')
  }

  const mine = params.get('mine')
  if (mine === '1' || mine === 'true') {
    conditions.push({ id: nextId(), field: 'owner', op: 'is_any_of', value: ['me'] })
    consumed.push('mine')
  }

  const due = params.get('due') || params.get('dueBy')
  if (due) {
    conditions.push({ id: nextId(), field: 'nextStepDueAt', op: 'before', value: due })
    consumed.push('due', 'dueBy')
  }

  // Legacy stale=1 was a live relative filter; the DSL has only absolute dates, so it is dropped.
  if (params.has('stale')) consumed.push('stale')

  return { conditions, consumedKeys: consumed }
}
