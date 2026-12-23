import { useMaskCurrency } from '@/shared/components/money'
import { useFiverrTeamPerformance, type FiverrTeamMember } from '../use-fiverr-dashboard'
import type { DashboardFilters } from '../types'

function Avatar({ member }: { member: FiverrTeamMember }) {
  if (member.avatarUrl) {
    return (
      <img
        src={member.avatarUrl}
        alt={member.name}
        className="w-10 h-10 rounded-full object-cover"
      />
    )
  }
  return (
    <div className="w-10 h-10 rounded-full bg-warm border border-border flex items-center justify-center text-sm font-medium text-ink">
      {member.initials}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex flex-col">
      <span className="text-[11px] uppercase tracking-wide text-muted">{label}</span>
      <span className="text-sm font-medium text-ink mt-0.5">{value}</span>
    </div>
  )
}

function TeamCard({ member, totalLeads }: { member: FiverrTeamMember; totalLeads: number }) {
  const maskCurrency = useMaskCurrency()
  const leadPct = totalLeads > 0 ? (member.leads / totalLeads) * 100 : 0

  return (
    <div className="bg-white border border-border rounded-xl p-4 flex flex-col">
      <div className="flex items-center gap-3">
        <Avatar member={member} />
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink truncate">{member.name}</p>
          <p className="text-xs text-muted">
            {member.leads} lead{member.leads === 1 ? '' : 's'} · {leadPct.toFixed(1)}%
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 mt-4">
        <Stat label="Won" value={member.won} />
        <Stat label="In Prog" value={member.inProgress} />
        <Stat label="Lost" value={member.lost} />
        <Stat label="Conv" value={`${member.conversion}%`} />
        <div className="col-span-2">
          <Stat label="Pipeline" value={maskCurrency(member.pipelineValue)} />
        </div>
      </div>
    </div>
  )
}

export function TeamPerformanceSection({ filters }: { filters: DashboardFilters }) {
  const query = useFiverrTeamPerformance(filters)
  const data = query.data

  return (
    <div className="mt-8">
      <div>
        <h2
          className="text-xl text-ink"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
        >
          Team Performance
        </h2>
        <p className="text-sm text-muted mt-1">By account owner, for the selected date range</p>
      </div>

      {query.isLoading || !data ? (
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="bg-white border border-border rounded-xl h-40 animate-pulse" />
          ))}
        </div>
      ) : data.members.length === 0 ? (
        <p className="mt-4 text-sm text-muted">
          No leads with an account owner in this date range. Set a primary owner on Fiverr accounts
          to populate this section.
        </p>
      ) : (
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {data.members.map((member) => (
            <TeamCard key={member.id} member={member} totalLeads={data.totalLeads} />
          ))}
        </div>
      )}
    </div>
  )
}
