import { useState } from 'react'
import { toast } from 'sonner'
import { ConfirmModal } from '@/shared/components/checklist/confirm-modal'
import { UserAvatar } from '@/shared/components/user-avatar'
import { useAuthStore } from '@/shared/lib/auth'
import { useTeamDaily, useMarkNoShow, useClearLeave } from '../api'
import { AttendanceRowMenu } from './attendance-row-menu'
import { FixCheckoutModal } from './fix-checkout-modal'
import { EditAttendanceModal } from './edit-attendance-modal'
import { MarkLeaveModal } from './mark-leave-modal'
import { AddAttendanceModal } from './add-attendance-modal'
import { LateBadge } from './late-badge'
import { StatusPill } from './attendance-status-pill'
import { ShiftPill } from '@/features/team/components/shift-pill'
import type { AttendanceLocation, AttendanceRecordDTO } from '../types'

function fmtTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true })
}

function fmtHours(ms: number | undefined | null): string {
  if (ms == null) return '—'
  return (ms / 3_600_000).toFixed(1)
}

function prettyDate(date: string): string {
  return new Date(date + 'T00:00:00').toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function LocSummary({ record }: { record: AttendanceRecordDTO | null }) {
  if (!record || (record.totals.officeMs === 0 && record.totals.remoteMs === 0)) {
    const open = record?.segments.find((s) => s.endedAt === null)
    if (!open) return <span className="text-muted">—</span>
    const loc: AttendanceLocation = open.location
    return (
      <span
        className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ${
          loc === 'OFFICE' ? 'bg-tag-blue text-tag-blue-text' : 'bg-tag-purple text-tag-purple-text'
        }`}
      >
        {loc === 'OFFICE' ? 'Office' : 'Remote'}
      </span>
    )
  }
  const officeH = fmtHours(record.totals.officeMs)
  const remoteH = fmtHours(record.totals.remoteMs)
  const parts: string[] = []
  if (record.totals.officeMs > 0) parts.push(`${officeH}h office`)
  if (record.totals.remoteMs > 0) parts.push(`${remoteH}h remote`)
  return <span className="text-xs text-muted">{parts.join(' · ')}</span>
}

export function DailyView({
  date,
  onPrev,
  onNext,
}: {
  date: string
  onPrev: () => void
  onNext: () => void
}) {
  const role = useAuthStore((s) => s.user?.role)
  const isHr = role === 'HR' || role === 'OWNER'
  const { data, isLoading } = useTeamDaily(date)
  const noShow = useMarkNoShow()
  const clearLeave = useClearLeave()
  const [menu, setMenu] = useState<{
    record: AttendanceRecordDTO | null
    userId: string
    userName: string
    x: number
    y: number
  } | null>(null)
  const [fixOpen, setFixOpen] = useState<AttendanceRecordDTO | null>(null)
  const [editOpen, setEditOpen] = useState<AttendanceRecordDTO | null>(null)
  const [leaveOpen, setLeaveOpen] = useState<{
    userId: string
    userName: string
    date: string
    currentReason?: AttendanceRecordDTO['leaveReason']
    currentNote?: string | null
  } | null>(null)
  const [addOpen, setAddOpen] = useState(false)
  const [pendingAction, setPendingAction] = useState<{
    kind: 'clearLeave' | 'noShow'
    recordId: string
    userName: string
  } | null>(null)
  const [addPrefill, setAddPrefill] = useState<{ userId: string } | null>(null)

  const userNameOf = (id: string) => {
    const u = data?.rows.find((r) => r.user.id === id)?.user
    return u ? `${u.firstName} ${u.lastName}` : 'this user'
  }

  return (
    <>
      <div className="bg-white border border-border rounded-lg overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-5 py-3 border-b border-border bg-surface flex-shrink-0">
          <h2 className="text-sm font-medium text-ink">Daily attendance</h2>
          <div className="flex items-center gap-3">
            {isHr && (
              <button
                data-manage="teamAttendance"
                type="button"
                onClick={() => {
                  setAddPrefill(null)
                  setAddOpen(true)
                }}
                className="rounded-full bg-accent px-3 py-1 text-xs font-medium text-surface hover:bg-ink cursor-pointer"
              >
                + Add attendance
              </button>
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onPrev}
                className="text-muted hover:text-ink text-xs px-2 py-1 rounded hover:bg-warm cursor-pointer"
              >
                &larr; Prev
              </button>
              <span className="text-xs text-muted min-w-[160px] text-center">
                {prettyDate(date)}
              </span>
              <button
                type="button"
                onClick={onNext}
                className="text-muted hover:text-ink text-xs px-2 py-1 rounded hover:bg-warm cursor-pointer"
              >
                Next &rarr;
              </button>
            </div>
          </div>
        </div>

        {isLoading || !data ? (
          <div className="p-8 flex items-center justify-center">
            <div className="w-5 h-5 border-2 border-ink/20 border-t-ink rounded-full animate-spin" />
          </div>
        ) : (
          <div className="overflow-y-auto overflow-x-auto max-h-[calc(100vh-300px)]">
            <table className="w-full text-sm">
              <thead className="sticky top-0 z-10 bg-surface">
                <tr className="border-b border-border text-left">
                  <th className="py-2 px-4 font-medium text-muted">User</th>
                  <th className="py-2 px-4 font-medium text-muted">Shift</th>
                  <th className="min-w-[9rem] py-2 px-4 font-medium text-muted">Check-in</th>
                  <th className="min-w-[7rem] py-2 px-4 font-medium text-muted">Status</th>
                  <th className="py-2 px-4 font-medium text-muted">Breaks</th>
                  <th className="py-2 px-4 font-medium text-muted">Check-out</th>
                  <th className="py-2 px-4 font-medium text-muted">Where</th>
                  <th className="py-2 px-4 font-medium text-muted text-right">Net</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map(({ user, record, holiday }) => {
                  const breakCount = record?.breaks.length ?? 0
                  const breakMin = record ? Math.round(record.totals.breakMs / 60000) : 0
                  return (
                    <tr
                      key={user.id}
                      className="border-b border-border last:border-b-0 hover:bg-surface"
                      onContextMenu={(e) => {
                        if (!isHr) return
                        e.preventDefault()
                        setMenu({
                          record,
                          userId: user.id,
                          userName: `${user.firstName} ${user.lastName}`,
                          x: e.clientX,
                          y: e.clientY,
                        })
                      }}
                    >
                      <td className="py-2 px-4">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <UserAvatar
                            name={`${user.firstName} ${user.lastName}`}
                            src={user.avatarUrl}
                            userId={user.id}
                            size="md"
                          />
                          <div className="min-w-0">
                            <div className="font-medium text-ink truncate">
                              {user.firstName} {user.lastName}
                            </div>
                            <div className="text-[11px] text-muted uppercase tracking-wide">
                              {user.role}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2 px-4">
                        <ShiftPill shift={user.shift} nameOnly />
                      </td>
                      <td className="min-w-[9rem] py-2 px-4 text-muted">
                        <span className="inline-flex items-center gap-2 whitespace-nowrap">
                          <span>{fmtTime(record?.checkedInAt)}</span>
                          {record && holiday?.days !== 1 && <LateBadge record={record} />}
                        </span>
                      </td>
                      <td className="min-w-[7rem] py-2 px-4">
                        <StatusPill record={record} holiday={holiday} />
                      </td>
                      <td className="py-2 px-4 text-muted">
                        {breakCount ? `${breakMin}m · ${breakCount}` : '—'}
                      </td>
                      <td className="py-2 px-4 text-muted">
                        {record?.checkedOutAt ? (
                          fmtTime(record.checkedOutAt)
                        ) : isHr &&
                          record &&
                          (record.status === 'OPEN' || record.status === 'MISSED_CHECKOUT') ? (
                          <button
                            data-manage="teamAttendance"
                            type="button"
                            onClick={() => setFixOpen(record)}
                            className="text-xs text-accent hover:text-ink underline-offset-2 hover:underline cursor-pointer"
                          >
                            + Set checkout
                          </button>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2 px-4">
                        <LocSummary record={record} />
                      </td>
                      <td className="py-2 px-4 text-right font-medium">
                        {fmtHours(record?.totals.netMs)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {menu && (
        <AttendanceRowMenu
          pos={{ x: menu.x, y: menu.y }}
          isOnLeave={menu.record?.status === 'ON_LEAVE' || menu.record?.leaveReason != null}
          canSetCheckout={!!menu.record && menu.record.status !== 'NO_SHOW'}
          canEdit={!!menu.record && menu.record.status !== 'NO_SHOW'}
          canAddAttendance={!menu.record || menu.record.status === 'NO_SHOW'}
          onSetCheckout={() => {
            if (menu.record) setFixOpen(menu.record)
            setMenu(null)
          }}
          onEditTimes={() => {
            if (menu.record) setEditOpen(menu.record)
            setMenu(null)
          }}
          onChangeLocation={() => {
            if (menu.record) setEditOpen(menu.record)
            setMenu(null)
          }}
          onAddAttendance={() => {
            setAddPrefill({ userId: menu.userId })
            setAddOpen(true)
            setMenu(null)
          }}
          onMarkLeave={() => {
            setLeaveOpen({ userId: menu.userId, userName: menu.userName, date })
            setMenu(null)
          }}
          onUpdateLeave={() => {
            if (menu.record?.status === 'ON_LEAVE' || menu.record?.leaveReason != null) {
              setLeaveOpen({
                userId: menu.userId,
                userName: menu.userName,
                date,
                currentReason: menu.record.leaveReason,
                currentNote: menu.record.leaveNote,
              })
            }
            setMenu(null)
          }}
          onClearLeave={() => {
            if (menu.record) {
              setPendingAction({
                kind: 'clearLeave',
                recordId: menu.record.id,
                userName: menu.userName,
              })
            }
            setMenu(null)
          }}
          onMarkNoShow={() => {
            if (menu.record) {
              setPendingAction({
                kind: 'noShow',
                recordId: menu.record.id,
                userName: userNameOf(menu.userId),
              })
            }
            setMenu(null)
          }}
          onClose={() => setMenu(null)}
        />
      )}

      <ConfirmModal
        open={!!pendingAction}
        onClose={() => setPendingAction(null)}
        onConfirm={() => {
          if (!pendingAction) return
          if (pendingAction.kind === 'clearLeave') {
            clearLeave.mutate(pendingAction.recordId, {
              onSuccess: () => toast.success('Leave cleared'),
              onError: () => toast.error('Failed to clear leave'),
            })
          } else {
            noShow.mutate(pendingAction.recordId, {
              onSuccess: () => toast.success('Marked as no-show'),
              onError: () => toast.error('Failed to mark no-show'),
            })
          }
          setPendingAction(null)
        }}
        title={pendingAction?.kind === 'noShow' ? 'Mark as no-show' : 'Clear leave'}
        message={
          pendingAction?.kind === 'noShow'
            ? `Mark ${pendingAction.userName} as no-show? This will delete today's check-in, segments, and breaks. This cannot be undone.`
            : `Clear leave for ${pendingAction?.userName ?? ''} on ${prettyDate(date)}?`
        }
        confirmLabel={pendingAction?.kind === 'noShow' ? 'Mark no-show' : 'Clear leave'}
        danger
      />

      {fixOpen && <FixCheckoutModal record={fixOpen} onClose={() => setFixOpen(null)} />}
      {editOpen && <EditAttendanceModal record={editOpen} onClose={() => setEditOpen(null)} />}
      {leaveOpen && (
        <MarkLeaveModal
          userId={leaveOpen.userId}
          userName={leaveOpen.userName}
          date={leaveOpen.date}
          currentReason={leaveOpen.currentReason}
          currentNote={leaveOpen.currentNote}
          onClose={() => setLeaveOpen(null)}
        />
      )}
      {addOpen && (
        <AddAttendanceModal
          defaultDate={date}
          roster={data?.rows.map((r) => r.user) ?? []}
          defaultUserId={addPrefill?.userId}
          lockUser={!!addPrefill}
          onClose={() => {
            setAddOpen(false)
            setAddPrefill(null)
          }}
        />
      )}
    </>
  )
}
