import { Money } from '@/shared/components/money'
import type { DashboardStats } from '../types'

interface FiverrLeadsPanelProps {
  items: DashboardStats['fiverrLeads']
  onOpen: (id: string) => void
}

const STATUS_LABEL = {
  NEW: 'New',
  PURSUING: 'Pursuing',
  IN_PROGRESS: 'In Progress',
} as const

const STATUS_CLASS = {
  NEW: 'bg-blue-50 text-blue-700',
  PURSUING: 'bg-amber-50 text-amber-700',
  IN_PROGRESS: 'bg-green-50 text-green-700',
} as const

export function FiverrLeadsPanel({ items, onOpen }: FiverrLeadsPanelProps) {
  return (
    <div className="bg-white border border-border rounded-xl p-5">
      <h2 className="text-sm font-semibold text-ink mb-4">Fiverr Leads</h2>

      {!items.length ? (
        <p className="text-sm text-muted py-4 text-center">No active Fiverr leads</p>
      ) : (
        <div className="h-72 overflow-y-auto pr-1 space-y-2">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onOpen(item.id)}
              className="w-full text-left border border-border rounded-lg px-3 py-2.5 hover:bg-warm transition-colors"
            >
              <p className="text-sm text-ink truncate" title={item.title}>
                {item.title}
              </p>
              <div className="flex items-center justify-between gap-2 mt-1.5">
                <Money amount={item.budget} fallback="—" className="text-xs font-medium text-ink" />
                <span
                  className={`shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-full ${STATUS_CLASS[item.status]}`}
                >
                  {STATUS_LABEL[item.status]}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
