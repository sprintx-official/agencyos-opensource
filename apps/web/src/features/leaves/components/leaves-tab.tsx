import { useState } from 'react'
import { useAuthStore } from '@/shared/lib/auth'
import { ApplyLeaveModal } from './apply-leave-modal'
import { BalanceStrip } from './balance-strip'
import { MyRequestsTable } from './my-requests-table'
import { TeamLeadInbox } from './team-lead-inbox'

export function LeavesTab() {
  const role = useAuthStore((s) => s.user?.role)
  const [applyOpen, setApplyOpen] = useState(false)

  // Owner has no balance/quota system; everyone else does.
  const showBalance = role !== 'OWNER'

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
        <h2 className="text-sm font-medium text-ink">Leaves</h2>
        <button
          data-manage="attendance"
          type="button"
          onClick={() => setApplyOpen(true)}
          className="text-xs bg-ink text-white px-3 py-1.5 rounded hover:opacity-90 cursor-pointer"
        >
          + Apply for leave
        </button>
      </div>

      {showBalance && <BalanceStrip />}

      <TeamLeadInbox />

      <MyRequestsTable />

      <ApplyLeaveModal open={applyOpen} onClose={() => setApplyOpen(false)} />
    </div>
  )
}
