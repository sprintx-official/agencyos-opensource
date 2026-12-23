import type { BlockerInfo, BlockerStatus } from '@agencyos/types'

export function dueDateUrgency(dueDate: string | null): { className: string; label?: string } {
  if (!dueDate) return { className: 'text-muted' }
  const due = new Date(dueDate)
  const now = new Date()
  const diffMs = due.getTime() - now.getTime()
  const diffHours = diffMs / (1000 * 60 * 60)
  if (diffMs < 0) return { className: 'text-tag-red-text font-medium', label: 'overdue' }
  if (diffHours < 24) return { className: 'text-tag-amber-text font-medium', label: 'due soon' }
  return { className: 'text-muted' }
}

export function dueDateCardAccent(
  dueDate: string | null,
  status: BlockerStatus,
): 'overdue' | 'dueToday' | null {
  if (!dueDate || status === 'RESOLVED') return null
  const due = new Date(dueDate)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const dueDay = new Date(due.getFullYear(), due.getMonth(), due.getDate())
  if (dueDay.getTime() < today.getTime()) return 'overdue'
  if (dueDay.getTime() === today.getTime()) return 'dueToday'
  return null
}

export const BLOCKER_STATUS_BADGE: Record<
  BlockerStatus,
  { bg: string; text: string; label: string }
> = {
  PENDING: { bg: 'bg-tag-blue', text: 'text-tag-blue-text', label: 'Pending' },
  IN_PROGRESS: { bg: 'bg-tag-amber', text: 'text-tag-amber-text', label: 'In Progress' },
  RESOLVED: { bg: 'bg-tag-green', text: 'text-tag-green-text', label: 'Resolved' },
}

export function blockerListLabel(b: BlockerInfo, max = 80): string {
  const source = (b.title?.trim() || b.description?.trim() || '').trim()
  if (source.length <= max) return source
  return source.slice(0, max - 1) + '…'
}
