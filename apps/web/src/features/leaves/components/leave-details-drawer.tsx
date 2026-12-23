import type { ReactNode } from 'react'
import { Modal } from '@/shared/components/modal/modal'
import { extractErrorMessage } from '@/shared/lib/api'
import { useLeaveDetails } from '../api'
import type { LeaveHistoryDTO, LeaveRequestDTO } from '../types'
import { KIND_LABEL, STATUS_LABEL, STAGE_LABEL } from './leaves-helpers'
import { LEAVE_TYPE_LABELS } from '@agencyos/types'

function timestamp(value: string | null) {
  return value
    ? new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'long' })
    : 'Not recorded'
}

const FIELD_LABEL: Record<string, string> = {
  type: 'Type',
  kind: 'Kind',
  half: 'Half',
  startDate: 'Start date',
  endDate: 'End date',
  shortStart: 'Short leave start',
  shortEnd: 'Short leave end',
  totalDays: 'Days',
  isUnpaid: 'Unpaid',
  reason: 'Reason',
  status: 'Status',
  approverId: 'HR decision actor',
  decidedAt: 'HR decision time',
  decisionNote: 'HR note',
  managerApprovedById: 'Manager decision actor',
  managerApprovedAt: 'Manager decision time',
  managerDecisionNote: 'Manager note',
}

function display(value: string | number | boolean | null) {
  if (value === null) return 'Not set'
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  const labels: Record<string, string> = {
    ...LEAVE_TYPE_LABELS,
    ...KIND_LABEL,
    ...STATUS_LABEL,
    FIRST: 'First half',
    SECOND: 'Second half',
  }
  return labels[String(value)] ?? String(value)
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted mb-1">{label}</dt>
      <dd className="whitespace-pre-wrap break-words text-sm text-ink">{children}</dd>
    </div>
  )
}

function Decision({
  title,
  name,
  actorId,
  at,
  note,
  empty,
}: {
  title: string
  name: string | null
  actorId: string | null
  at: string | null
  note: string | null
  empty: string
}) {
  return (
    <section className="border border-border rounded-lg p-4 space-y-3">
      <h3 className="font-medium text-sm">{title}</h3>
      {at || actorId ? (
        <dl className="grid gap-3 sm:grid-cols-2">
          <Field label="Decided by">{name ?? actorId ?? 'Not recorded'}</Field>
          <Field label="When">{timestamp(at)}</Field>
          <div className="sm:col-span-2">
            <Field label="Note">{note ?? 'No note recorded'}</Field>
          </div>
        </dl>
      ) : (
        <p className="text-sm text-muted">{empty}</p>
      )}
    </section>
  )
}

function historyValue(
  field: string,
  value: string | number | boolean | null,
  actorNames: Record<string, string>,
) {
  if (typeof value === 'string' && (field === 'decidedAt' || field === 'managerApprovedAt'))
    return timestamp(value)
  if (typeof value === 'string' && (field === 'approverId' || field === 'managerApprovedById'))
    return actorNames[value] ?? `Unknown user (${value})`
  return display(value)
}

function HistoryEntry({
  entry,
  actorNames,
}: {
  entry: LeaveHistoryDTO
  actorNames: Record<string, string>
}) {
  return (
    <li className="border-l-2 border-border pl-4 py-1 space-y-2">
      <p className="text-sm font-medium">{entry.description}</p>
      <p className="text-xs text-muted">
        {entry.actorName ?? entry.actorId ?? 'Actor not recorded'} · {timestamp(entry.createdAt)}
      </p>
      {entry.changes === null && entry.action !== 'CREATED' ? (
        <p className="text-xs text-muted">
          Before and after values were not recorded for this older event.
        </p>
      ) : !entry.changes || entry.changes.length === 0 ? (
        <p className="text-xs text-muted">
          {entry.action === 'CREATED' ? 'Leave record created.' : 'No leave field values changed.'}
        </p>
      ) : (
        <dl className="space-y-3">
          {entry.changes.map((change) => (
            <div key={change.field} className="text-sm">
              <dt className="text-xs text-muted">{FIELD_LABEL[change.field] ?? change.field}</dt>
              <dd className="grid gap-1 sm:grid-cols-2 mt-1">
                <div className="min-w-0 rounded bg-surface p-2 whitespace-pre-wrap break-words">
                  <span className="text-muted text-xs block">Before</span>
                  {historyValue(change.field, change.before, actorNames)}
                </div>
                <div className="min-w-0 rounded bg-surface p-2 whitespace-pre-wrap break-words">
                  <span className="text-muted text-xs block">After</span>
                  {historyValue(change.field, change.after, actorNames)}
                </div>
              </dd>
            </div>
          ))}
        </dl>
      )}
    </li>
  )
}

function RequestDetails({
  request: r,
  history,
  actorNames,
}: {
  request: LeaveRequestDTO
  history: LeaveHistoryDTO[]
  actorNames: Record<string, string>
}) {
  const creation = history.find((entry) => entry.action === 'CREATED')
  return (
    <div className="space-y-6">
      <dl className="grid gap-4 sm:grid-cols-2">
        <Field label="Employee">{r.userName}</Field>
        <Field label="Request created">{timestamp(r.createdAt)}</Field>
        <Field label="Status">
          {STATUS_LABEL[r.status]}
          {r.stage ? ` · ${STAGE_LABEL[r.stage]}` : ''}
        </Field>
        <Field label="Type">{r.type ? LEAVE_TYPE_LABELS[r.type] : 'Not assigned'}</Field>
        <Field label="Kind">
          {KIND_LABEL[r.kind]}
          {r.half ? ` · ${display(r.half)}` : ''}
        </Field>
        <Field label="Days / payment">
          {r.totalDays} days · {r.isUnpaid ? 'Unpaid' : 'Paid'}
        </Field>
        <Field label="Start date">{r.startDate}</Field>
        <Field label="End date">{r.endDate}</Field>
        {(r.shortStart || r.shortEnd) && (
          <Field label="Short leave window">
            {r.shortStart ?? '—'} – {r.shortEnd ?? '—'}
          </Field>
        )}
        <div className="sm:col-span-2">
          <Field label="Reason">{r.reason || 'No reason recorded'}</Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Request ID">{r.id}</Field>
        </div>
      </dl>
      <section className="border border-border rounded-lg p-4 space-y-2">
        <h3 className="font-medium text-sm">Application</h3>
        <p className="text-sm">
          {creation
            ? `${creation.description === 'Employee applied for leave' ? 'Applied by' : 'Created on behalf of employee by'} ${creation.actorName ?? creation.actorId ?? 'actor not recorded'} · ${timestamp(creation.createdAt)}`
            : 'The original submission actor was not separately recorded. The employee and request creation time are shown above.'}
        </p>
      </section>
      <Decision
        title="Manager decision"
        name={r.managerApprovedByName}
        actorId={r.managerApprovedById}
        at={r.managerApprovedAt}
        note={r.managerDecisionNote}
        empty={
          r.managerUserId
            ? 'No manager decision recorded.'
            : 'No manager was assigned to this request.'
        }
      />
      <Decision
        title="HR / owner decision"
        name={r.approverName}
        actorId={r.approverId}
        at={r.decidedAt}
        note={r.decisionNote}
        empty="No HR / owner decision recorded."
      />
      <section className="space-y-4">
        <h3 className="font-medium">History</h3>
        <p className="text-xs text-muted">
          Available recorded activity is shown below. Older records may not contain every action or
          original field value. Approval fields above show the decision currently retained on the
          request.
        </p>
        {history.length ? (
          <ol className="space-y-5">
            {history.map((entry) => (
              <HistoryEntry key={entry.id} entry={entry} actorNames={actorNames} />
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted">No activity history was recorded for this request.</p>
        )}
      </section>
    </div>
  )
}

export function LeaveDetailsDrawer({
  requestId,
  onClose,
}: {
  requestId: string | null
  onClose: () => void
}) {
  const { data, isLoading, isError, error, refetch } = useLeaveDetails(requestId)
  return (
    <Modal
      open={!!requestId}
      onClose={onClose}
      unstyled
      ariaLabel="Leave request details"
      className="fixed inset-0 z-50 bg-black/30 flex justify-end"
    >
      <aside className="w-full max-w-2xl h-full bg-white shadow-xl flex flex-col">
        <header className="flex items-center justify-between border-b border-border p-5">
          <h2 className="font-semibold text-lg">Leave request details</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close leave details"
            className="text-sm cursor-pointer text-muted hover:text-ink"
          >
            Close
          </button>
        </header>
        <div className="overflow-y-auto p-5 flex-1">
          {isLoading && (
            <p role="status" className="text-sm text-muted">
              Loading leave details…
            </p>
          )}
          {isError ? (
            <div role="alert" className="space-y-3 text-sm">
              <p>{extractErrorMessage(error, 'Could not load leave details')}</p>
              <button
                type="button"
                onClick={() => refetch()}
                className="text-accent underline cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : (
            data && (
              <RequestDetails
                request={data.request}
                history={data.history}
                actorNames={data.actorNames}
              />
            )
          )}
        </div>
      </aside>
    </Modal>
  )
}
