import { isoToTime, durationLabel, isoFromEdit } from './attendance-edit-time'
import { Modal } from '@/shared/components/modal'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { usePatchBreak, usePatchSegment, useCreateBreak } from '../api'
import type { AttendanceLocation, AttendanceRecordDTO } from '../types'
import { TimePicker } from './time-picker'

interface Props {
  record: AttendanceRecordDTO
  onClose: () => void
}

interface SegmentEdit {
  startedAt: string
  endedAt: string
  location: AttendanceLocation
}

interface BreakEdit {
  startedAt: string
  endedAt: string
}

export function EditAttendanceModal({ record, onClose }: Props) {
  const patchSegment = usePatchSegment()
  const patchBreak = usePatchBreak()
  const createBreak = useCreateBreak()
  const [saving, setSaving] = useState(false)
  const [newBreak, setNewBreak] = useState<{ startedAt: string; endedAt: string } | null>(null)

  const anchor = record.checkedInAt ?? record.date

  const [segmentEdits, setSegmentEdits] = useState<Record<string, SegmentEdit>>(() => {
    const out: Record<string, SegmentEdit> = {}
    for (const s of record.segments) {
      out[s.id] = {
        startedAt: isoToTime(s.startedAt),
        endedAt: isoToTime(s.endedAt),
        location: s.location,
      }
    }
    return out
  })
  const [breakEdits, setBreakEdits] = useState<Record<string, BreakEdit>>(() => {
    const out: Record<string, BreakEdit> = {}
    for (const b of record.breaks) {
      out[b.id] = {
        startedAt: isoToTime(b.startedAt),
        endedAt: isoToTime(b.endedAt),
      }
    }
    return out
  })

  const [dirtySegments, setDirtySegments] = useState<Set<string>>(new Set())
  const [dirtyBreaks, setDirtyBreaks] = useState<Set<string>>(new Set())

  function markSegmentDirty(id: string) {
    setDirtySegments((prev) => {
      if (prev.has(id)) return prev
      const next = new Set(prev)
      next.add(id)
      return next
    })
  }

  function markBreakDirty(id: string) {
    setDirtyBreaks((prev) => {
      if (prev.has(id)) return prev
      const next = new Set(prev)
      next.add(id)
      return next
    })
  }

  function updateSegment(id: string, patch: Partial<SegmentEdit>) {
    setSegmentEdits((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }))
    markSegmentDirty(id)
  }

  function updateBreak(id: string, patch: Partial<BreakEdit>) {
    setBreakEdits((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }))
    markBreakDirty(id)
  }

  const dateLabel = useMemo(() => {
    return new Date(anchor).toLocaleDateString([], {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    })
  }, [anchor])

  const hasEdits = dirtySegments.size > 0 || dirtyBreaks.size > 0
  const isBusy = saving || patchSegment.isPending || patchBreak.isPending

  async function save() {
    setSaving(true)
    try {
      for (const seg of record.segments) {
        if (!dirtySegments.has(seg.id)) continue
        const edit = segmentEdits[seg.id]
        const patch: {
          location?: AttendanceLocation
          startedAt?: string
          endedAt?: string | null
        } = {}
        if (edit.location !== seg.location) patch.location = edit.location
        const startISO = isoFromEdit(anchor, edit.startedAt)
        if (startISO && startISO !== seg.startedAt) patch.startedAt = startISO
        if (seg.endedAt !== null) {
          const endISO = isoFromEdit(anchor, edit.endedAt)
          if (endISO && endISO !== seg.endedAt) patch.endedAt = endISO
        }
        if (Object.keys(patch).length === 0) continue
        await patchSegment.mutateAsync({ recordId: record.id, segmentId: seg.id, patch })
      }
      for (const br of record.breaks) {
        if (!dirtyBreaks.has(br.id)) continue
        const edit = breakEdits[br.id]
        const patch: { startedAt?: string; endedAt?: string | null } = {}
        const startISO = isoFromEdit(anchor, edit.startedAt)
        if (startISO && startISO !== br.startedAt) patch.startedAt = startISO
        if (br.endedAt !== null) {
          const endISO = isoFromEdit(anchor, edit.endedAt)
          if (endISO && endISO !== br.endedAt) patch.endedAt = endISO
        }
        if (Object.keys(patch).length === 0) continue
        await patchBreak.mutateAsync({ recordId: record.id, breakId: br.id, patch })
      }
      toast.success('Attendance updated')
      onClose()
    } catch (err) {
      const message = err instanceof Error ? err.message : 'unknown error'
      toast.error(`Failed to save: ${message}`)
    } finally {
      setSaving(false)
    }
  }

  if (!record.checkedInAt) return null

  return (
    <Modal
      open
      onClose={onClose}
      unstyled
      ariaLabel="Edit attendance"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
    >
      <div
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border border-border bg-white p-5 shadow-xl sm:max-w-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3
          className="text-lg font-medium"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
        >
          Edit attendance
        </h3>
        <p className="mt-1 text-xs text-muted">{dateLabel}</p>
        <p className="mt-2 text-xs text-muted">
          To change the check-in or check-out time, edit the first or last segment respectively.
          Mark-as-no-show or set-checkout-time live in the row menu.
        </p>

        <section className="mt-5">
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
            Segments
          </h4>
          {record.segments.length === 0 ? (
            <p className="rounded-lg border border-border bg-surface px-3 py-3 text-xs text-muted">
              No segments on this record.
            </p>
          ) : (
            <ul className="space-y-2">
              {record.segments.map((seg) => {
                const edit = segmentEdits[seg.id]
                const isOpen = seg.endedAt === null
                const startISO = isoFromEdit(anchor, edit.startedAt)
                const endISO = isOpen ? null : isoFromEdit(anchor, edit.endedAt)
                return (
                  <li key={seg.id} className="rounded-lg border border-border bg-surface p-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="flex items-center gap-2 text-xs text-muted">
                        Start
                        <TimePicker
                          value={edit.startedAt}
                          onChange={(v) => updateSegment(seg.id, { startedAt: v })}
                          ariaLabel="Segment start"
                        />
                      </label>
                      <label className="flex items-center gap-2 text-xs text-muted">
                        End
                        <TimePicker
                          value={edit.endedAt}
                          onChange={(v) => updateSegment(seg.id, { endedAt: v })}
                          disabled={isOpen}
                          ariaLabel="Segment end"
                        />
                      </label>
                      <div className="ml-auto flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateSegment(seg.id, { location: 'OFFICE' })}
                          className={`rounded-full px-3 py-1 text-xs font-medium bg-tag-blue text-tag-blue-text cursor-pointer ${
                            edit.location === 'OFFICE' ? '' : 'opacity-50'
                          }`}
                        >
                          Office
                        </button>
                        <button
                          type="button"
                          onClick={() => updateSegment(seg.id, { location: 'REMOTE' })}
                          className={`rounded-full px-3 py-1 text-xs font-medium bg-tag-purple text-tag-purple-text cursor-pointer ${
                            edit.location === 'REMOTE' ? '' : 'opacity-50'
                          }`}
                        >
                          Remote
                        </button>
                      </div>
                    </div>
                    <p className="mt-2 text-xs text-muted">
                      Duration: <span className="text-ink">{durationLabel(startISO, endISO)}</span>
                      {isOpen && <span className="ml-2 italic">currently open</span>}
                    </p>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">Breaks</h4>
            {!newBreak && (
              <button
                type="button"
                onClick={() => setNewBreak({ startedAt: '13:00', endedAt: '13:30' })}
                className="rounded-full border border-border bg-white px-2.5 py-0.5 text-xs text-ink hover:bg-warm cursor-pointer"
              >
                + Add break
              </button>
            )}
          </div>
          {newBreak && (
            <div className="mb-2 rounded-lg border border-border bg-surface p-3">
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-xs text-muted">
                  Start
                  <TimePicker
                    value={newBreak.startedAt}
                    onChange={(v) =>
                      setNewBreak((prev) => (prev ? { ...prev, startedAt: v } : null))
                    }
                    ariaLabel="New break start"
                  />
                </label>
                <label className="flex items-center gap-2 text-xs text-muted">
                  End
                  <TimePicker
                    value={newBreak.endedAt}
                    onChange={(v) => setNewBreak((prev) => (prev ? { ...prev, endedAt: v } : null))}
                    ariaLabel="New break end"
                  />
                </label>
                <div className="ml-auto flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setNewBreak(null)}
                    className="rounded-full border border-border px-3 py-1 text-xs text-muted hover:bg-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={createBreak.isPending}
                    onClick={() => {
                      const startISO = isoFromEdit(anchor, newBreak.startedAt)
                      const endISO = isoFromEdit(anchor, newBreak.endedAt)
                      if (!startISO || !endISO) return
                      createBreak.mutate(
                        { recordId: record.id, startedAt: startISO, endedAt: endISO },
                        {
                          onSuccess: () => {
                            toast.success('Break added')
                            setNewBreak(null)
                          },
                          onError: (err) => {
                            const e = err as {
                              response?: { data?: { error?: { message?: string } } }
                            }
                            toast.error(e?.response?.data?.error?.message ?? 'Failed to add break')
                          },
                        },
                      )
                    }}
                    className="rounded-full bg-accent px-3 py-1 text-xs text-surface hover:bg-ink disabled:opacity-50 cursor-pointer"
                  >
                    {createBreak.isPending ? 'Adding…' : 'Add'}
                  </button>
                </div>
              </div>
              <p className="mt-2 text-xs text-muted">
                Duration:{' '}
                <span className="text-ink">
                  {durationLabel(
                    isoFromEdit(anchor, newBreak.startedAt),
                    isoFromEdit(anchor, newBreak.endedAt),
                  )}
                </span>
              </p>
            </div>
          )}
          {record.breaks.length === 0 ? (
            <p className="rounded-lg border border-border bg-surface px-3 py-3 text-xs text-muted">
              No breaks on this record.
            </p>
          ) : (
            <ul className="space-y-2">
              {record.breaks.map((br) => {
                const edit = breakEdits[br.id]
                const isOpen = br.endedAt === null
                const startISO = isoFromEdit(anchor, edit.startedAt)
                const endISO = isOpen ? null : isoFromEdit(anchor, edit.endedAt)
                return (
                  <li key={br.id} className="rounded-lg border border-border bg-surface p-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="flex items-center gap-2 text-xs text-muted">
                        Start
                        <TimePicker
                          value={edit.startedAt}
                          onChange={(v) => updateBreak(br.id, { startedAt: v })}
                          ariaLabel="Break start"
                        />
                      </label>
                      <label className="flex items-center gap-2 text-xs text-muted">
                        End
                        <TimePicker
                          value={edit.endedAt}
                          onChange={(v) => updateBreak(br.id, { endedAt: v })}
                          disabled={isOpen}
                          ariaLabel="Break end"
                        />
                      </label>
                    </div>
                    <p className="mt-2 text-xs text-muted">
                      Duration: <span className="text-ink">{durationLabel(startISO, endISO)}</span>
                      {isOpen && <span className="ml-2 italic">currently open</span>}
                    </p>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-border px-4 py-1.5 text-sm text-ink hover:bg-warm cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isBusy || !hasEdits}
            onClick={save}
            className="rounded-full bg-accent px-4 py-1.5 text-sm text-surface hover:bg-ink disabled:opacity-50 cursor-pointer"
          >
            Save
          </button>
        </div>
      </div>
    </Modal>
  )
}
