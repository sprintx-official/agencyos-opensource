const statusTone: Record<string, string> = {
  ACTIVE: 'bg-surface text-muted',
  ON_LEAVE: 'bg-amber-50 text-amber-700',
  RESIGNED: 'bg-slate-100 text-slate-600',
  TERMINATED: 'bg-slate-100 text-slate-600',
}

const pill = 'rounded px-2 py-0.5 text-[10px] uppercase tracking-wide'

export function EmploymentStatusBadge({ status }: { status: string }) {
  return (
    <span className={`${pill} ${statusTone[status] ?? 'bg-surface text-muted'}`}>
      {status.replaceAll('_', ' ')}
    </span>
  )
}
