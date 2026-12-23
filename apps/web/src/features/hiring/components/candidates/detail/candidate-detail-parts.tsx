import type { ReactNode } from 'react'
import { CANDIDATE_STATUS_TAG_COLORS } from '@/shared/lib/constants'
import type { CandidateDTO } from '../../../types'
import { statusLabel } from './candidate-detail-utils'

export function StatusChip({ status }: { status: CandidateDTO['status'] }) {
  return (
    <span
      className={`inline-flex items-center rounded px-2 py-0.5 text-[11px] font-medium ${
        CANDIDATE_STATUS_TAG_COLORS[status] ?? 'bg-gray-100 text-gray-600'
      }`}
    >
      {statusLabel(status)}
    </span>
  )
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <div className="text-xs font-semibold uppercase tracking-wide text-muted mb-2">{children}</div>
  )
}
