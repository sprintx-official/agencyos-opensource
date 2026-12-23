import { CANDIDATE_STATUS_TAG_COLORS, JOB_OPENING_STATUS_TAG_COLORS } from '@/shared/lib/constants'
import type { CandidateDTO, JobOpeningStatus } from '../../types'
import { candidateStatusLabel } from './job-opening-detail-utils'

const STATUS_LABEL: Record<JobOpeningStatus, string> = {
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
  CLOSED: 'Closed',
}

export function CloseIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="w-4 h-4"
    >
      <path d="M6 18 18 6M6 6l12 12" />
    </svg>
  )
}

export function ChartIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 3v18h18" />
      <rect x="7" y="11" width="3" height="6" />
      <rect x="13" y="7" width="3" height="10" />
    </svg>
  )
}

export function StatusBadge({ status }: { status: JobOpeningStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded px-2 py-0.5 text-[11px] font-semibold ${
        JOB_OPENING_STATUS_TAG_COLORS[status] ?? 'bg-warm text-muted'
      }`}
    >
      {STATUS_LABEL[status]}
    </span>
  )
}

export function OverviewCell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="bg-surface rounded-lg p-4">
      <p className="text-xs text-muted">{label}</p>
      <div className="text-sm font-semibold text-ink mt-1">{children}</div>
    </div>
  )
}

const STAT_LABEL_COLOR = {
  total: 'text-tag-blue-text',
  selected: 'text-tag-green-text',
  filled: 'text-tag-purple-text',
  remaining: 'text-tag-amber-text',
} as const

export function StatCard({
  label,
  value,
  tone,
}: {
  label: string
  value: number
  tone: keyof typeof STAT_LABEL_COLOR
}) {
  return (
    <div className="rounded-lg border border-border p-4">
      <p className={`text-xs font-medium ${STAT_LABEL_COLOR[tone]}`}>{label}</p>
      <p className="text-2xl font-semibold text-ink mt-1 tabular-nums">{value}</p>
    </div>
  )
}

export function CandidatesTable({
  candidates,
  loading,
  showStatus,
  emptyMessage,
  onView,
}: {
  candidates: CandidateDTO[]
  loading: boolean
  showStatus: boolean
  emptyMessage: string
  onView: (id: string) => void
}) {
  const colSpan = showStatus ? 5 : 4
  return (
    <div className="bg-white border border-border rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="bg-surface border-b border-border text-left">
              <th className="px-5 py-2.5 text-[11px] uppercase tracking-wider font-medium text-muted">
                Name
              </th>
              <th className="px-5 py-2.5 text-[11px] uppercase tracking-wider font-medium text-muted">
                Email
              </th>
              <th className="px-5 py-2.5 text-[11px] uppercase tracking-wider font-medium text-muted whitespace-nowrap">
                Phone
              </th>
              {showStatus && (
                <th className="px-5 py-2.5 text-[11px] uppercase tracking-wider font-medium text-muted">
                  Status
                </th>
              )}
              <th className="px-5 py-2.5 text-[11px] uppercase tracking-wider font-medium text-muted text-right">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={colSpan} className="py-10 px-5 text-center text-muted text-sm">
                  Loading…
                </td>
              </tr>
            ) : candidates.length === 0 ? (
              <tr>
                <td colSpan={colSpan} className="py-12 px-5 text-center text-muted text-sm">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              candidates.map((c) => (
                <tr
                  key={c.id}
                  className="border-b border-border last:border-b-0 hover:bg-warm/40 transition-colors"
                >
                  <td className="px-5 py-3 text-sm font-medium text-ink">{c.name}</td>
                  <td className="px-5 py-3 text-sm text-muted">{c.email ?? '—'}</td>
                  <td className="px-5 py-3 text-sm text-muted whitespace-nowrap">
                    {c.phone ?? '—'}
                  </td>
                  {showStatus && (
                    <td className="px-5 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          CANDIDATE_STATUS_TAG_COLORS[c.status] ?? 'bg-warm text-muted'
                        }`}
                      >
                        {candidateStatusLabel(c.status)}
                      </span>
                    </td>
                  )}
                  <td className="px-5 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onView(c.id)}
                      className="text-sm font-medium text-accent hover:underline cursor-pointer"
                    >
                      View Details
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
