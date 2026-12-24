import { useCanSee } from '@/shared/lib/access'
import { useMemo } from 'react'
import { useAccountOpportunities } from '@/features/accounts/api'
import { Money } from '@/shared/components/money'
import type { OpportunityStatus } from '@agencyos/types'

interface OpportunityRow {
  id: string
  status: OpportunityStatus
  budget: string | null
}

const ACTIVE_STATUSES: OpportunityStatus[] = ['IN_PROGRESS', 'INTERVIEWING']
const INACTIVE_STATUSES: OpportunityStatus[] = ['NEW', 'INBOX', 'PURSUING', 'APPLIED']
const LOST_STATUSES: OpportunityStatus[] = ['LOST', 'SKIPPED']

function sumBudgets(rows: OpportunityRow[], statuses: OpportunityStatus[]): number {
  const set = new Set(statuses)
  return rows.reduce(
    (total, row) => (set.has(row.status) && row.budget ? total + Number(row.budget) : total),
    0,
  )
}

interface AccountPipelineStatsProps {
  accountId: string
}

export function AccountPipelineStats({ accountId }: AccountPipelineStatsProps) {
  const showAmounts = useCanSee()({ path: '/opportunities' })
  const { data: opportunities = [] } = useAccountOpportunities<OpportunityRow>(accountId, 30 * 1000)

  const stats = useMemo(
    () => [
      { label: 'Active Pipeline', value: sumBudgets(opportunities, ACTIVE_STATUSES) },
      { label: 'Inactive Pipeline', value: sumBudgets(opportunities, INACTIVE_STATUSES) },
      { label: 'Lost Pipeline', value: sumBudgets(opportunities, LOST_STATUSES) },
    ],
    [opportunities],
  )

  // Amounts belong to Opportunities, which a custom role may not have.
  if (!showAmounts) return null

  return (
    <div className="grid grid-cols-3 gap-4">
      {stats.map((stat) => (
        <div key={stat.label} className="bg-white border border-border rounded-xl p-4 text-center">
          <p
            className="text-xl md:text-2xl"
            style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          >
            <Money amount={stat.value} />
          </p>
          <p className="text-xs text-muted mt-0.5 uppercase tracking-wider">{stat.label}</p>
        </div>
      ))}
    </div>
  )
}
