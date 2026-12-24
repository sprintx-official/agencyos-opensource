import { useState } from 'react'
import { toast } from 'sonner'
import { Popover } from '@/shared/components/popover'
import { SelectMenu } from '@/shared/components/select-menu'
import { extractErrorMessage } from '@/shared/lib/api'
import { useEmployees } from '@/features/employees/api/employees'
import { useDeleteLeaveDeduction, useLeaveDeductions } from '../api'
import type { LeaveDeductionDTO } from '../types'
import { CutLeaveModal } from './cut-leave-modal'
import { LEAVE_TYPE_LABELS } from '@agencyos/types'

function formatDate(value: string): string {
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export function AdminDeductionsTab() {
  const { data: employees } = useEmployees()
  const [userId, setUserId] = useState('')
  const [adding, setAdding] = useState(false)
  const [menu, setMenu] = useState<{ row: LeaveDeductionDTO; anchor: HTMLElement } | null>(null)
  const { data: rows = [], isLoading } = useLeaveDeductions(userId)
  const remove = useDeleteLeaveDeduction()

  const employeeOptions = [
    { value: '', label: 'All employees' },
    ...(employees ?? []).map((employee) => ({
      value: employee.userId,
      label: `${employee.user.firstName} ${employee.user.lastName}`,
    })),
  ]

  async function undo(row: LeaveDeductionDTO) {
    setMenu(null)
    try {
      await remove.mutateAsync(row.id)
      toast.success(`Leave given back to ${row.userName}`)
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not undo'))
    }
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <SelectMenu
          ariaLabel="Employee"
          value={userId}
          options={employeeOptions}
          onChange={setUserId}
          searchable
          className="min-w-60"
        />
        <button
          data-manage="leave"
          type="button"
          onClick={() => setAdding(true)}
          className="text-sm bg-ink text-white px-4 py-1.5 rounded hover:opacity-90 cursor-pointer"
        >
          Cut leave
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-white">
        <table className="w-full min-w-140 text-left text-sm">
          <thead className="bg-surface text-xs text-muted">
            <tr>
              <th className="px-4 py-3">Date</th>
              <th>Employee</th>
              <th>Type</th>
              <th>Days</th>
              <th>Reason</th>
              <th>Cut by</th>
              <th aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.id}
                onContextMenu={(event) => {
                  event.preventDefault()
                  setMenu({ row, anchor: event.currentTarget })
                }}
                className="border-t border-border text-ink"
              >
                <td className="px-4 py-3 text-xs">{formatDate(row.date)}</td>
                <td className="font-medium">{row.userName}</td>
                <td className="text-xs">{LEAVE_TYPE_LABELS[row.type]}</td>
                <td className="text-xs">{row.days}</td>
                <td className="text-xs text-muted max-w-64 truncate" title={row.reason}>
                  {row.reason}
                </td>
                <td className="text-xs text-muted">{row.createdByName}</td>
                <td className="p-2 text-right">
                  <button
                    type="button"
                    aria-label={`Actions for ${row.userName}`}
                    className="cursor-pointer rounded-md px-3 py-2 hover:bg-warm"
                    onClick={(event) => setMenu({ row, anchor: event.currentTarget })}
                  >
                    •••
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!isLoading && rows.length === 0 && (
          <p className="p-10 text-center text-sm text-muted">
            No leave has been cut yet. Use “Cut leave” to take days off someone’s balance.
          </p>
        )}
      </div>

      <Popover
        anchorElement={menu?.anchor}
        open={menu !== null}
        onClose={() => setMenu(null)}
        align="end"
      >
        <div role="menu" className="w-44 rounded-lg border border-border bg-white p-1 shadow-lg">
          <button
            type="button"
            role="menuitem"
            className="block w-full cursor-pointer rounded px-3 py-2 text-left text-xs text-red-700 hover:bg-red-50"
            onClick={() => menu && undo(menu.row)}
          >
            Undo — give leave back
          </button>
        </div>
      </Popover>

      {adding && <CutLeaveModal onClose={() => setAdding(false)} initialUserId={userId} />}
    </div>
  )
}
