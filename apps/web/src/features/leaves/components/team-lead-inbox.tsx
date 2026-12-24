import { useState } from 'react'
import { toast } from 'sonner'
import { extractErrorMessage } from '@/shared/lib/api'
import { useApproveLeave, useInboxMeta, useLeaveInbox, useManagerApproveLeave } from '../api'
import { KIND_LABEL, dateRangeLabel } from './leaves-helpers'
import { ApproveTypeModal } from './approve-type-modal'
import { RejectModal } from './reject-modal'
import { LEAVE_TYPE_LABELS } from '@agencyos/types'

export function TeamLeadInbox() {
  const { data, isLoading } = useLeaveInbox('PENDING')
  const { data: meta } = useInboxMeta()
  const approve = useApproveLeave()
  const managerApprove = useManagerApproveLeave()
  const [rejectId, setRejectId] = useState<string | null>(null)
  const [pickTypeForId, setPickTypeForId] = useState<string | null>(null)

  // HR/Owner decide; a report-holder only endorses. Hidden for employees who can do neither.
  const isFinalApprover = meta?.isApprover ?? false
  const canApprove = isFinalApprover || (meta?.reportsCount ?? 0) > 0
  if (!canApprove) return null
  if (isLoading) return null
  const requests = data ?? []

  async function handleApprove(id: string) {
    try {
      if (isFinalApprover) {
        await approve.mutateAsync({ id })
        toast.success('Request approved')
      } else {
        await managerApprove.mutateAsync(id)
        toast.success('Endorsed — sent to HR for final approval')
      }
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not approve'))
    }
  }

  return (
    <>
      <div className="mb-5">
        <h2 className="text-sm font-medium text-ink mb-2">
          {isFinalApprover
            ? 'Inbox — pending decisions'
            : 'Inbox — requests needing your endorsement'}
          {meta && meta.reportsCount > 0 && (
            <span className="ml-2 text-xs text-muted font-normal">
              ({meta.reportsCount} report{meta.reportsCount === 1 ? '' : 's'} assigned to you)
            </span>
          )}
        </h2>
        <div className="bg-white border border-border rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left bg-surface">
                  <th className="py-2 px-4 font-medium text-muted">Employee</th>
                  <th className="py-2 px-4 font-medium text-muted">Type</th>
                  <th className="py-2 px-4 font-medium text-muted">Kind</th>
                  <th className="py-2 px-4 font-medium text-muted">Dates</th>
                  <th className="py-2 px-4 font-medium text-muted">Reason</th>
                  <th className="py-2 px-4 font-medium text-muted text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {requests.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 px-4 text-center text-muted text-sm">
                      No pending requests. New requests from your team will appear here.
                      {!isFinalApprover && ' Endorsed requests move to HR for final approval.'}
                    </td>
                  </tr>
                ) : (
                  requests.map((r) => (
                    <tr key={r.id} className="border-b border-border last:border-b-0">
                      <td className="py-2 px-4 text-ink">{r.userName}</td>
                      <td className="py-2 px-4 text-muted">
                        {r.type ? (
                          LEAVE_TYPE_LABELS[r.type]
                        ) : isFinalApprover && r.kind !== 'SHORT' ? (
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
                        {r.kind === 'SHORT' &&
                          r.shortStart &&
                          r.shortEnd &&
                          ` ${r.shortStart}–${r.shortEnd}`}
                      </td>
                      <td
                        className="py-2 px-4 text-muted text-xs max-w-xs truncate"
                        title={r.reason}
                      >
                        {r.reason}
                      </td>
                      <td className="py-2 px-4 text-right">
                        <button
                          data-manage="attendance"
                          type="button"
                          onClick={() => {
                            if (isFinalApprover && r.type === null && r.kind !== 'SHORT') {
                              setPickTypeForId(r.id)
                            } else {
                              handleApprove(r.id)
                            }
                          }}
                          disabled={
                            isFinalApprover
                              ? approve.isPending && approve.variables?.id === r.id
                              : managerApprove.isPending && managerApprove.variables === r.id
                          }
                          className="text-xs text-tag-green-text hover:underline mr-3 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:no-underline"
                        >
                          {isFinalApprover
                            ? approve.isPending && approve.variables?.id === r.id
                              ? 'Approving…'
                              : r.type === null && r.kind !== 'SHORT'
                                ? 'Pick & Approve'
                                : 'Approve'
                            : managerApprove.isPending && managerApprove.variables === r.id
                              ? 'Endorsing…'
                              : 'Endorse'}
                        </button>
                        <button
                          data-manage="attendance"
                          type="button"
                          onClick={() => setRejectId(r.id)}
                          className="text-xs text-tag-red-text hover:underline cursor-pointer"
                        >
                          Reject
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <RejectModal
        requestId={rejectId}
        onClose={() => setRejectId(null)}
        mode={isFinalApprover ? 'final' : 'manager'}
      />
      <ApproveTypeModal requestId={pickTypeForId} onClose={() => setPickTypeForId(null)} />
    </>
  )
}
