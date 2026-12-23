import { useQuery } from '@tanstack/react-query'
import { fetchDashboard } from '../../api'

export function QueueDashboardCard() {
  const q = useQuery({
    queryKey: ['file-intelligence', 'dashboard'],
    queryFn: fetchDashboard,
    refetchInterval: 5000,
  })

  if (q.isLoading) return <Card title="Queue">Loading…</Card>
  if (q.isError || !q.data) return <Card title="Queue">Failed to load</Card>

  const { dashboard } = q.data
  return (
    <Card title="Queue">
      <div className="grid grid-cols-4 gap-4">
        <Stat label="Pending" value={dashboard.pending} />
        <Stat label="Processing" value={dashboard.processing} />
        <Stat label="Failed (24h)" value={dashboard.failedLast24h} valueClass="text-tag-red-text" />
        <Stat
          label="Extracted today"
          value={dashboard.extractedToday}
          valueClass="text-tag-green-text"
        />
      </div>
      {dashboard.perFormat.length > 0 && (
        <div className="mt-4 pt-4 border-t border-border">
          <div className="text-xs uppercase tracking-wide text-muted mb-2">
            By format (all-time)
          </div>
          <ul className="grid grid-cols-3 gap-2 text-sm">
            {dashboard.perFormat.map((p) => (
              <li key={p.extractor} className="flex justify-between">
                <span>{p.extractor}</span>
                <span className="text-muted">{p.count}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  )
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="bg-white border border-border rounded-xl p-5">
      <h2 className="text-sm font-medium text-ink mb-3">{title}</h2>
      {children}
    </section>
  )
}

function Stat({ label, value, valueClass }: { label: string; value: number; valueClass?: string }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-muted">{label}</div>
      <div className={`text-2xl text-ink mt-1 ${valueClass ?? ''}`}>{value}</div>
    </div>
  )
}
