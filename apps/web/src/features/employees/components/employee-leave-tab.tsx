import { useAllLeaveRequests } from '@/features/leaves/api'
import { LeaveAllocationsEditor } from '@/features/leaves/components/leave-allocations-editor'

export function EmployeeLeaveTab({
  userId,
  onSetJoiningDate,
}: {
  userId: string
  onSetJoiningDate?: () => void
}) {
  const leaves = useAllLeaveRequests({ userId })

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-border bg-white p-5">
        <h2 className="mb-4 font-semibold text-ink">Leave balances</h2>
        <LeaveAllocationsEditor userId={userId} onSetJoiningDate={onSetJoiningDate} />
      </section>
      <section className="rounded-xl border border-border bg-white p-5">
        <h2 className="font-semibold text-ink">Leave history</h2>
        {leaves.isLoading ? (
          <p className="mt-3 text-sm text-muted">Loading leave history…</p>
        ) : null}
        {!leaves.isLoading && !leaves.data?.length ? (
          <p className="mt-3 text-sm text-muted">No leave requests found.</p>
        ) : null}
        {leaves.data?.length ? (
          <div className="mt-4 space-y-2">
            {leaves.data.map((leave) => (
              <div
                key={leave.id}
                className="flex justify-between rounded-lg bg-surface px-4 py-3 text-sm"
              >
                <span>{leave.type?.replaceAll('_', ' ') ?? 'Leave'}</span>
                <span className="text-muted">
                  {leave.startDate} – {leave.endDate}
                </span>
              </div>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  )
}
