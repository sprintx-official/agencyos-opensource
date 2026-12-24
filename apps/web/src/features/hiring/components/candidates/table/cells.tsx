import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useModalPortal } from '@/shared/components/modal'
import { Eye, Pencil, Trash2 } from 'lucide-react'
import type { CandidateDTO } from '../../../types'

export function ReadOnlyValue({ children }: { children: React.ReactNode }) {
  return <div className="w-full truncate text-sm text-ink">{children || '—'}</div>
}

export function EditWrap({
  editable,
  readOnly,
  children,
}: {
  editable: boolean
  readOnly: React.ReactNode
  children: React.ReactNode
}) {
  if (!editable) return <ReadOnlyValue>{readOnly}</ReadOnlyValue>
  return (
    <div className="w-full min-w-0" onClick={(event) => event.stopPropagation()}>
      {children}
    </div>
  )
}

export function LongTextCell({
  value,
  onSave,
}: {
  value: string | null
  onSave: (value: string | null) => Promise<void>
}) {
  const createPortal = useModalPortal(() => {
    setEditing(false)
  })
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value ?? '')
  const [position, setPosition] = useState({ top: 0, left: 0 })
  const triggerRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (!editing) return
    setDraft(value ?? '')
    setTimeout(() => inputRef.current?.focus(), 0)
  }, [editing, value])

  useLayoutEffect(() => {
    if (!editing || !triggerRef.current) return
    const rect = triggerRef.current.getBoundingClientRect()
    setPosition({
      top: Math.min(rect.bottom + 4, window.innerHeight - 220),
      left: Math.min(rect.left, window.innerWidth - 328),
    })
  }, [editing])

  async function save() {
    const next = draft.trim() || null
    if (next !== value) await onSave(next)
    setEditing(false)
  }

  return (
    <>
      <button
        data-manage-value="hiring"
        ref={triggerRef}
        type="button"
        title="Click to edit"
        onClick={() => setEditing(true)}
        className="w-full truncate rounded px-1 -mx-1 py-0.5 text-left text-sm hover:bg-warm/50 cursor-text"
      >
        {value || <span className="text-muted">—</span>}
      </button>
      {editing &&
        createPortal(
          <div
            data-candidate-text-popover
            className="fixed z-70 w-80 rounded-lg border border-border bg-white p-3 shadow-xl"
            style={position}
            onClick={(event) => event.stopPropagation()}
          >
            <textarea
              ref={inputRef}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              rows={5}
              className="w-full resize-y rounded-md border border-border p-2 text-sm text-ink outline-none focus:ring-1 focus:ring-accent"
            />
            <div className="mt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-md px-2.5 py-1.5 text-xs text-muted hover:bg-warm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={save}
                className="rounded-md bg-accent px-2.5 py-1.5 text-xs font-medium text-white"
              >
                Save
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}

export function CandidateLinkCell({ href, label }: { href: string | null; label: string }) {
  if (!href) return <ReadOnlyValue>—</ReadOnlyValue>
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      onClick={(event) => event.stopPropagation()}
      className="block w-full truncate text-sm text-accent hover:underline"
    >
      {label}
    </a>
  )
}

export function CandidateActionsCell({
  candidate,
  canManage,
  onOpen,
  onEdit,
  onDelete,
}: {
  candidate: CandidateDTO
  canManage: boolean
  onOpen: (candidate: CandidateDTO) => void
  onEdit: (candidate: CandidateDTO) => void
  onDelete: (candidate: CandidateDTO) => void
}) {
  const action = (callback: (candidate: CandidateDTO) => void) => (event: React.MouseEvent) => {
    event.stopPropagation()
    callback(candidate)
  }

  return (
    <div className="flex w-full items-center justify-end gap-1">
      <button
        type="button"
        title="View candidate"
        onClick={action(onOpen)}
        className="rounded p-1.5 text-muted hover:bg-warm hover:text-ink"
      >
        <Eye size={14} />
      </button>
      {canManage && (
        <>
          <button
            data-manage="hiring"
            type="button"
            title="Edit candidate"
            onClick={action(onEdit)}
            className="rounded p-1.5 text-muted hover:bg-warm hover:text-ink"
          >
            <Pencil size={14} />
          </button>
          <button
            data-manage="hiring"
            type="button"
            title="Delete candidate"
            onClick={action(onDelete)}
            className="rounded p-1.5 text-muted hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 size={14} />
          </button>
        </>
      )}
    </div>
  )
}
