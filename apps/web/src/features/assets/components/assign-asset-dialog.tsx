import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { UserAvatar } from '@/shared/components/user-avatar'
import { Modal } from '@/shared/components/modal/modal'
import { extractErrorMessage } from '@/shared/lib/api'
import { useActiveUsers, useAssignAsset } from '../api'
import type { AssetDTO } from '../types'
import { AssetSummaryCard } from './asset-summary-card'

interface Props {
  open: boolean
  onClose: () => void
  asset: AssetDTO | null
}

function roleLabel(role: string): string {
  return role.charAt(0) + role.slice(1).toLowerCase()
}

export function AssignAssetDialog({ open, onClose, asset }: Props) {
  const [query, setQuery] = useState('')
  const [userId, setUserId] = useState('')
  const [note, setNote] = useState('')

  const { data: users } = useActiveUsers()
  const assign = useAssignAsset()

  useEffect(() => {
    if (open) {
      setQuery('')
      setUserId('')
      setNote('')
    }
  }, [open])

  const selectable = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (users ?? [])
      .filter((u) => u.role !== 'CLIENT')
      .filter((u) => (q ? `${u.firstName} ${u.lastName}`.toLowerCase().includes(q) : true))
  }, [users, query])

  const selected = useMemo(
    () => (users ?? []).find((u) => u.id === userId) ?? null,
    [users, userId],
  )

  async function submit() {
    if (!asset) return
    if (!userId) {
      toast.error('Select an employee')
      return
    }
    try {
      await assign.mutateAsync({ id: asset.id, userId, note: note.trim() || undefined })
      toast.success('Asset assigned')
      onClose()
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Assign failed'))
    }
  }

  return (
    <Modal open={open} onClose={onClose}>
      <div className="bg-white rounded-2xl border border-border shadow-2xl w-full max-w-md mx-4 sm:mx-0 modal-panel">
        <div className="flex items-start justify-between px-6 pt-6 pb-4 border-b border-border">
          <div>
            <h2
              className="text-2xl text-ink"
              style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
            >
              Assign asset
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Hand this asset to an employee and log who has it.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-muted hover:text-ink text-xl leading-none px-2 cursor-pointer"
          >
            ×
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          {asset && <AssetSummaryCard asset={asset} />}

          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search employees…"
            className="w-full border border-border rounded-lg px-3 py-2.5 text-sm bg-surface focus:outline-none focus:ring-1 focus:ring-accent"
          />

          <div className="border border-border rounded-xl overflow-hidden max-h-50 overflow-y-auto">
            {selectable.length === 0 ? (
              <div className="px-4 py-6 text-center text-sm text-muted">No employees found.</div>
            ) : (
              selectable.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setUserId(u.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 border-b border-border last:border-b-0 cursor-pointer text-left ${userId === u.id ? 'bg-tag-blue/40' : 'hover:bg-warm'}`}
                >
                  <UserAvatar name={`${u.firstName} ${u.lastName}`} src={u.avatarUrl} size="sm" />
                  <span className="text-sm text-ink flex-1 truncate">
                    {u.firstName} {u.lastName}
                  </span>
                  {userId === u.id ? (
                    <span className="text-tag-blue-text font-bold">✓</span>
                  ) : (
                    <span className="text-[10px] font-medium text-muted bg-warm rounded px-1.5 py-0.5">
                      {u.role ? roleLabel(u.role) : ''}
                    </span>
                  )}
                </button>
              ))
            )}
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-muted mb-1.5">
              Note (optional)
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="e.g. includes stand + HDMI cable"
              className="w-full border border-border rounded-lg px-3 py-2.5 text-sm bg-surface resize-y min-h-16 focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-border bg-surface rounded-b-2xl">
          <button
            type="button"
            onClick={onClose}
            className="text-sm text-muted hover:text-ink px-3 py-1.5 rounded hover:bg-warm cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={assign.isPending}
            className="text-sm bg-ink text-white px-4 py-2 rounded-lg hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {assign.isPending
              ? 'Assigning…'
              : selected
                ? `Assign to ${selected.firstName}`
                : 'Assign'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
