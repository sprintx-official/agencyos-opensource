import { SelectMenu } from '@/shared/components/select-menu'
import { LeaveDetailsDrawer } from './leave-details-drawer'
import { useState } from 'react'
import { toast } from 'sonner'
import { ConfirmModal } from '@/shared/components/checklist'
import { extractErrorMessage } from '@/shared/lib/api'
import { useAllLeaveRequests, useApproveLeave, useCancelDecidedLeave, useDeleteLeave } from '../api'
import { useEmployees } from '@/features/employees/api/employees'
import type { AttendanceLeaveReason, LeaveRequestDTO, LeaveStatus } from '../types'
import {
  KIND_LABEL,
  STAGE_LABEL,
  STAGE_TONE,
  STATUS_LABEL,
  STATUS_TONE,
  dateRangeLabel,
} from './leaves-helpers'
import { ApproveTypeModal } from './approve-type-modal'
import { RejectModal } from './reject-modal'
import { LEAVE_TYPE_LABELS } from '@agencyos/types'
import { LEAVE_TYPES } from '@agencyos/types'

const STATUS_OPTIONS: { value: LeaveStatus | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'CANCELLED', label: 'Cancelled' },
]

const TYPE_OPTIONS: { value: AttendanceLeaveReason | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'All types' },
  ...LEAVE_TYPES.map((value) => ({ value, label: LEAVE_TYPE_LABELS[value] })),
]

export function AdminRequestsTable() {
  const [detailsId, setDetailsId] = useState<string | null>(null)
  const [status, setStatus] = useState<LeaveStatus | 'ALL'>('PENDING')
  const [type, setType] = useState<AttendanceLeaveReason | 'ALL'>('ALL')
  const [userId, setUserId] = useState<string>('')
  const { data: employees } = useEmployees()
  const { data, isLoading } = useAllLeaveRequests({
    status: status === 'ALL' ? undefined : status,
    type: type === 'ALL' ? undefined : type,
    userId: userId || undefined,
  })
  const employeeOptions = [
    { value: '', label: 'All employees' },
    ...(employees ?? []).map((e) => ({
      value: e.userId,
      label: [`${e.user.firstName} ${e.user.lastName}`, e.user.role].filter(Boolean).join(' — '),
    })),
  ]
  const approve = useApproveLeave()
  const del = useDeleteLeave()
  const cancelDecided = useCancelDecidedLeave()
  const [rejectId, setRejectId] = useState<string | null>(null)
  const [pickTypeForId, setPickTypeForId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<LeaveRequestDTO | null>(null)
  const [cancelTarget, setCancelTarget] = useState<LeaveRequestDTO | null>(null)

  async function handleApprove(id: string) {
    try {
      await approve.mutateAsync({ id })
      toast.success('Approved')
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Approve failed'))
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    try {
      await del.mutateAsync(deleteTarget.id)
      setDeleteTarget(null)
      toast.success('Leave deleted')
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Delete failed'))
    }
  }

  async function handleCancelLeave() {
    if (!cancelTarget) return
    try {
      await cancelDecided.mutateAsync(cancelTarget.id)
      setCancelTarget(null)
      toast.success('Leave cancelled')
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Cancel failed'))
    }
  }

  return (
    <>
      <div className="flex items-center gap-3 mb-3 flex-wrap">
        <SelectMenu
          ariaLabel="Employee"
          value={userId}
          options={employeeOptions}
          onChange={setUserId}
          placeholder="All employees"
          searchable
          className="min-w-48"
        />
        <SelectMenu
          ariaLabel="Status"
          value={status}
          options={STATUS_OPTIONS}
          onChange={setStatus}
          className="min-w-0!"
        />
        <SelectMenu
          ariaLabel="Type"
          value={type}
          options={TYPE_OPTIONS}
          onChange={setType}
          className="min-w-0!"
        />
        {(userId || status !== 'PENDING' || type !== 'ALL') && (
          <button
            type="button"
            onClick={() => {
              setUserId('')
              setStatus('PENDING')
              setType('ALL')
            }}
            className="text-xs text-muted hover:text-ink underline cursor-pointer"
          >
            Reset
          </button>
        )}
      </div>

      <div className="bg-white border border-border rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left bg-surface">
                <th className="py-2 px-4 font-medium text-muted">Employee</th>
                <th className="py-2 px-4 font-medium text-muted">Type</th>
                <th className="py-2 px-4 font-medium text-muted">Kind</th>
                <th className="py-2 px-4 font-medium text-muted">Dates</th>
                <th className="py-2 px-4 font-medium text-muted text-right">Days</th>
                <th className="py-2 px-4 font-medium text-muted">Reason</th>
                <th className="py-2 px-4 font-medium text-muted">Status</th>
                <th className="py-2 px-4 font-medium text-muted">Decided by</th>
                <th className="py-2 px-4"></th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="py-6 px-4 text-center text-muted">
                    Loading…
                  </td>
                </tr>
              ) : !data || data.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-6 px-4 text-center text-muted">
                    No requests.
                  </td>
                </tr>
              ) : (
                data.map((r) => (
                  <tr key={r.id} className="border-b border-border last:border-b-0">
                    <td className="py-2 px-4 text-ink">{r.userName}</td>
                    <td className="py-2 px-4 text-muted">
                      {r.type ? (
                        LEAVE_TYPE_LABELS[r.type]
                      ) : r.status === 'PENDING' && r.kind !== 'SHORT' ? (
                        <button
                          type="button"
                          onClick={() => setPickTypeForId(r.id)}
                          className="inline-flex items-center gap-1 rounded bg-tag-amber/20 hover:bg-tag-amber/30 text-tag-amber-text px-2 py-0.5 text-xs font-medium cursor-pointer transition"
                        >
                          Pick type ▾
                        </button>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                      {r.isUnpaid && (
                        <span className="ml-1 text-[10px] text-tag-red-text">(unpaid)</span>
                      )}
                    </td>
                    <td className="py-2 px-4 text-muted">{KIND_LABEL[r.kind]}</td>
                    <td className="py-2 px-4 text-muted tabular-nums">
                      {dateRangeLabel(r.startDate, r.endDate)}
                    </td>
                    <td className="py-2 px-4 text-right tabular-nums text-ink">{r.totalDays}</td>
                    <td className="py-2 px-4 text-muted text-xs max-w-xs truncate" title={r.reason}>
                      {r.reason}
                    </td>
                    <td className="py-2 px-4">
                      <span
                        className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-medium ${STATUS_TONE[r.status]}`}
                      >
                        {STATUS_LABEL[r.status]}
                      </span>
                      {r.status === 'PENDING' && r.stage && (
                        <span
                          className={`ml-2 rounded px-1.5 py-0.5 text-[10px] font-medium ${STAGE_TONE[r.stage]}`}
                        >
                          {STAGE_LABEL[r.stage]}
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-4 text-muted text-xs">
                      <div>{r.approverName ?? '—'}</div>
                      {r.decisionNote && (
                        <div
                          className="text-[11px] text-tag-red-text mt-0.5 max-w-xs truncate"
                          title={r.decisionNote}
                        >
                          {r.decisionNote}
                        </div>
                      )}
                      {r.managerApprovedByName && (
                        <div
                          className="mt-0.5 max-w-xs truncate"
                          title={r.managerDecisionNote ?? undefined}
                        >
                          {r.managerApprovedByName}
                          {r.managerDecisionNote ? `: ${r.managerDecisionNote}` : ' endorsed'}
                        </div>
                      )}
                    </td>
                    <td className="py-2 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setDetailsId(r.id)}
                        className="text-xs text-accent hover:underline mr-3 cursor-pointer"
                        aria-label={`View leave details for ${r.userName}`}
                      >
                        View details
                      </button>
                      {r.status === 'PENDING' && (
                        <>
                          <button
                            data-manage="leave"
                            type="button"
                            onClick={() => {
                              if (r.type === null && r.kind !== 'SHORT') {
                                setPickTypeForId(r.id)
                              } else {
                                handleApprove(r.id)
                              }
                            }}
                            disabled={approve.isPending && approve.variables?.id === r.id}
                            className="text-xs text-tag-green-text hover:underline mr-3 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:no-underline"
                          >
                            {approve.isPending && approve.variables?.id === r.id
                              ? 'Approving…'
                              : r.type === null && r.kind !== 'SHORT'
                                ? 'Pick & Approve'
                                : 'Approve'}
                          </button>
                          <button
                            data-manage="leave"
                            type="button"
                            onClick={() => setRejectId(r.id)}
                            className="text-xs text-tag-red-text hover:underline cursor-pointer"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {r.status === 'CANCELLED' && (
                        <button
                          data-manage="leave"
                          type="button"
                          onClick={() => setDeleteTarget(r)}
                          disabled={del.isPending && del.variables === r.id}
                          className="text-xs text-tag-red-text hover:underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:no-underline"
                        >
                          {del.isPending && del.variables === r.id ? 'Deleting…' : 'Delete'}
                        </button>
                      )}
                      {(r.status === 'APPROVED' || r.status === 'REJECTED') && (
                        <button
                          type="button"
                          onClick={() => setCancelTarget(r)}
                          disabled={cancelDecided.isPending && cancelDecided.variables === r.id}
                          className="text-xs text-tag-red-text hover:underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:no-underline"
                        >
                          {cancelDecided.isPending && cancelDecided.variables === r.id
                            ? 'Cancelling…'
                            : 'Cancel'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      <LeaveDetailsDrawer requestId={detailsId} onClose={() => setDetailsId(null)} />
      <RejectModal requestId={rejectId} onClose={() => setRejectId(null)} />
      <ApproveTypeModal requestId={pickTypeForId} onClose={() => setPickTypeForId(null)} />
      <ConfirmModal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        pending={del.isPending}
        title="Delete this leave permanently?"
        message={
          deleteTarget
            ? `${deleteTarget.userName}'s cancelled leave for ${dateRangeLabel(deleteTarget.startDate, deleteTarget.endDate)} is erased from the record. This cannot be undone.`
            : ''
        }
        confirmLabel="Delete permanently"
        danger
      />
      <ConfirmModal
        open={!!cancelTarget}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancelLeave}
        pending={cancelDecided.isPending}
        title="Cancel this leave?"
        message={
          cancelTarget
            ? `${cancelTarget.userName}'s leave for ${dateRangeLabel(cancelTarget.startDate, cancelTarget.endDate)} moves to Cancelled${cancelTarget.status === 'APPROVED' ? ', its attendance rows are removed, and the days go back to their balance' : ''}.`
            : ''
        }
        confirmLabel="Cancel leave"
        danger
      />
    </>
  )
}
