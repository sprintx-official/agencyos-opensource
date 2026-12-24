import { useState, useRef, useEffect } from 'react'
import { MoreHorizontal, X } from 'lucide-react'
import { useClickOutside } from '@/shared/hooks/use-click-outside'
import { BLOCKER_STATUS_BADGE } from '../blockers.utils'
import { BlockerFacts } from './blocker-facts'
import type { BlockerInfo, BlockerStatus, UserInfo } from '../types'

interface BlockerHeaderProps {
  blocker: BlockerInfo
  users: UserInfo[]
  onFieldChange: (key: string, value: unknown) => void
  onDelete: () => void
  onClose: () => void
  saveStatus: 'saved' | 'saving' | 'unsaved'
  canEdit: boolean
  canDelete: boolean
}

const STATUS_OPTIONS: { id: BlockerStatus; label: string }[] = [
  { id: 'PENDING', label: 'Pending' },
  { id: 'IN_PROGRESS', label: 'In Progress' },
  { id: 'RESOLVED', label: 'Resolved' },
]

function StatusBadge({
  status,
  onChange,
  canEdit,
}: {
  status: BlockerStatus
  onChange: (v: BlockerStatus) => void
  canEdit: boolean
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useClickOutside(ref, () => setOpen(false))

  const meta = BLOCKER_STATUS_BADGE[status]

  return (
    <div ref={ref} className="relative inline-flex">
      <button
        onClick={() => canEdit && setOpen(!open)}
        disabled={!canEdit}
        className={`${meta.bg} ${meta.text} px-2.5 py-0.5 rounded-md text-[11px] font-semibold transition-opacity ${
          canEdit ? 'cursor-pointer hover:opacity-80' : 'opacity-90 cursor-default'
        }`}
      >
        {meta.label}
      </button>
      {open && (
        <div
          className="absolute top-full left-0 mt-1 bg-white border border-border rounded-lg shadow-lg py-1 z-50 min-w-[140px]"
          onClick={(e) => e.stopPropagation()}
        >
          {STATUS_OPTIONS.map((opt) => {
            const m = BLOCKER_STATUS_BADGE[opt.id]
            return (
              <button
                key={opt.id}
                type="button"
                className="w-full px-3 py-1.5 text-xs hover:bg-warm cursor-pointer transition-colors flex items-center gap-2 text-left"
                onClick={() => {
                  onChange(opt.id)
                  setOpen(false)
                }}
              >
                <span className={`px-2 py-px rounded text-[10px] font-semibold ${m.bg} ${m.text}`}>
                  {opt.label}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function MoreMenu({ onDelete }: { onDelete: () => void }) {
  const [open, setOpen] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useClickOutside(ref, () => {
    setOpen(false)
    setConfirming(false)
  })

  return (
    <div ref={ref} className="relative inline-flex">
      <button
        onClick={() => setOpen(!open)}
        className="w-8 h-8 flex items-center justify-center rounded-lg text-muted hover:bg-warm hover:text-ink transition-all cursor-pointer"
        aria-label="More actions"
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>
      {open && !confirming && (
        <div className="absolute top-full right-0 mt-1 bg-white border border-border rounded-lg shadow-lg py-1 z-50 min-w-[150px]">
          <button
            data-manage="blockers"
            type="button"
            className="w-full text-left text-destructive text-xs px-3 py-1.5 hover:bg-warm cursor-pointer transition-colors"
            onClick={() => {
              setOpen(false)
              setConfirming(true)
            }}
          >
            Delete blocker
          </button>
        </div>
      )}
      {confirming && (
        <div className="absolute top-full right-0 mt-1 bg-white border border-border rounded-lg shadow-lg py-1.5 z-50 min-w-[170px] px-3">
          <p className="text-[11px] text-destructive font-medium mb-1.5">Delete this blocker?</p>
          <div className="flex gap-1.5">
            <button
              onClick={() => {
                setConfirming(false)
                onDelete()
              }}
              className="flex-1 bg-destructive text-white rounded px-2 py-1 text-[11px] font-medium hover:opacity-90"
            >
              Delete
            </button>
            <button
              onClick={() => setConfirming(false)}
              className="flex-1 bg-gray-100 text-ink rounded px-2 py-1 text-[11px] font-medium hover:bg-gray-200"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function SaveState({ status }: { status: 'saved' | 'saving' | 'unsaved' }) {
  if (status === 'saving') return <span className="text-[11px] text-tag-amber-text">Saving…</span>
  if (status === 'unsaved')
    return <span className="text-[11px] text-tag-amber-text">Unsaved changes</span>
  return <span className="text-[11px] text-tag-green-text">Saved</span>
}

export function BlockerHeader({
  blocker,
  users,
  onFieldChange,
  onDelete,
  onClose,
  saveStatus,
  canEdit,
  canDelete,
}: BlockerHeaderProps) {
  const blockerIdShort = `BLK-${blocker.id.slice(-4).toUpperCase()}`
  const [titleDraft, setTitleDraft] = useState(blocker.title ?? '')

  useEffect(() => {
    setTitleDraft(blocker.title ?? '')
  }, [blocker.id, blocker.title])

  const commitTitle = () => {
    const next = titleDraft.trim()
    if (!next) {
      setTitleDraft(blocker.title ?? '')
      return
    }
    if (next !== blocker.title) onFieldChange('title', next)
  }

  return (
    <div className="shrink-0 border-b border-border bg-white">
      <div className="flex items-center justify-between px-6 sm:px-7 py-3 border-b border-border/70">
        <div className="flex items-center gap-2.5 min-w-0">
          <StatusBadge
            status={blocker.status}
            onChange={(v) => onFieldChange('status', v)}
            canEdit={canEdit}
          />
          <span className="text-[11px] text-muted font-medium tracking-wide">{blockerIdShort}</span>
          <SaveState status={saveStatus} />
        </div>
        <div className="flex items-center gap-2">
          {canDelete && <MoreMenu onDelete={onDelete} />}
          <button
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 flex items-center justify-center rounded-lg text-muted hover:bg-warm hover:text-ink transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="px-6 sm:px-7 pt-5 pb-5 space-y-4">
        <input
          className="font-serif text-[30px] leading-tight font-normal text-ink border-none outline-none w-full bg-transparent placeholder:text-muted placeholder:italic"
          style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
          value={titleDraft}
          onChange={(e) => setTitleDraft(e.target.value)}
          onBlur={commitTitle}
          placeholder="Add a title…"
          readOnly={!canEdit}
        />

        <BlockerFacts
          blocker={blocker}
          users={users}
          onFieldChange={onFieldChange}
          canEdit={canEdit}
        />
      </div>
    </div>
  )
}
