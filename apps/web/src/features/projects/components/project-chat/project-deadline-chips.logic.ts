import { formatCompactDuration } from '@/shared/lib/format'
import type { DeliverableInfo } from '@agencyos/types'

export const HOUR_MS = 3_600_000
export const GAP_PX = 6

export interface DeadlineChip {
  id: string
  name: string
  deadlineMs: number
}

export function selectDeadlineChips(deliverables: DeliverableInfo[]): DeadlineChip[] {
  return deliverables
    .filter((d) => d.status === 'IN_PROGRESS' && !!d.internalDeadline)
    .map((d) => ({
      id: d.id,
      name: d.name,
      deadlineMs: new Date(d.internalDeadline as string).getTime(),
    }))
    .sort((a, b) => a.deadlineMs - b.deadlineMs)
}

export function countdownLabel(msLeft: number): string {
  return msLeft < 0 ? `${formatCompactDuration(-msLeft)} overdue` : formatCompactDuration(msLeft)
}

export function urgencyClass(msLeft: number): string {
  if (msLeft < 24 * HOUR_MS) return 'text-red-600 font-medium'
  if (msLeft < 48 * HOUR_MS) return 'text-amber-600 font-medium'
  return 'text-muted'
}

export function fitCount(
  widths: number[],
  available: number,
  badgeWidth: number,
  gap: number = GAP_PX,
): number {
  let used = 0
  let count = 0

  for (let i = 0; i < widths.length; i++) {
    const gapBefore = count > 0 ? gap : 0
    const stillToCome = widths.length - i - 1
    const reserve = stillToCome > 0 ? badgeWidth + gap : 0

    if (used + gapBefore + widths[i] + reserve > available) break
    used += gapBefore + widths[i]
    count++
  }

  return count
}
