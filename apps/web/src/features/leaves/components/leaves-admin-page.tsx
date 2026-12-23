import { useState } from 'react'
import { AdminRequestsTable } from './admin-requests-table'
import { AdminAllocationsTab } from './admin-allocations-tab'
import { AdminDeductionsTab } from './admin-deductions-tab'

type Tab = 'requests' | 'allocations' | 'deductions'

const TABS: { id: Tab; label: string }[] = [
  { id: 'requests', label: 'Requests' },
  { id: 'allocations', label: 'Allocations' },
  { id: 'deductions', label: 'Leave cuts' },
]

export function LeavesAdminPage() {
  const [tab, setTab] = useState<Tab>('requests')

  return (
    <div>
      <h1
        className="text-2xl text-ink mb-1 shrink-0"
        style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
      >
        Leaves Admin
      </h1>
      <p className="text-sm text-muted mb-5">
        Approve requests, set yearly allocations, and cut leave from balances.
      </p>

      <div className="mb-4">
        <div className="inline-flex gap-0.5 rounded-lg bg-warm p-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-md px-4 py-1.5 text-sm font-medium transition cursor-pointer ${tab === t.id ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'requests' && <AdminRequestsTable />}
      {tab === 'allocations' && <AdminAllocationsTab />}
      {tab === 'deductions' && <AdminDeductionsTab />}
    </div>
  )
}
