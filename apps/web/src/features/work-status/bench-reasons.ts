import type { BenchReason } from '@agencyos/types'

export const BENCH_REASONS: Array<{ value: BenchReason; label: string }> = [
  { value: 'NO_ASSIGNED_WORK', label: 'No assigned work' },
  { value: 'WAITING_FOR_FEEDBACK', label: 'Waiting for feedback' },
  { value: 'BLOCKED', label: 'Blocked' },
  { value: 'TRAINING', label: 'Training' },
  { value: 'INTERNAL_SUPPORT', label: 'Internal support' },
  { value: 'OTHER', label: 'Other' },
]
