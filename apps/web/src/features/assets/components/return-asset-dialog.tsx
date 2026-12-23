import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Modal } from '@/shared/components/modal/modal'
import { extractErrorMessage } from '@/shared/lib/api'
import { useReturnAsset } from '../api'
import type { AssetCondition, AssetDTO } from '../types'
import { CONDITION_LABEL, CONDITION_ORDER, formatDate } from './asset-helpers'
import { AssetSummaryCard } from './asset-summary-card'

interface Props {
  open: boolean
  onClose: () => void
  asset: AssetDTO | null
}

export function ReturnAssetDialog({ open, onClose, asset }: Props) {
  const [condition, setCondition] = useState<AssetCondition | null>(null)
  const [note, setNote] = useState('')
  const ret = useReturnAsset()

  useEffect(() => {
    if (open) {
      setCondition(null)
      setNote('')
    }
  }, [open])

  const assignee = asset?.currentAssigneeName ?? 'the employee'
  const since = asset?.currentAssignedAt ? formatDate(asset.currentAssignedAt) : null

  async function submit() {
    if (!asset) return
    try {
      await ret.mutateAsync({
        id: asset.id,
        condition: condition ?? undefined,
        note: note.trim() || undefined,
      })
      toast.success('Asset returned')
      onClose()
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Return failed'))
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
              Return asset
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Reclaim this asset from {assignee} and close the assignment.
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
          {asset && (
            <AssetSummaryCard
              asset={asset}
              sub={since ? `Assigned to ${assignee} since ${since}` : `Assigned to ${assignee}`}
            />
          )}

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-muted mb-1.5">
              Update condition (optional)
            </label>
            <div className="flex gap-2">
              {CONDITION_ORDER.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCondition((prev) => (prev === c ? null : c))}
                  className={`flex-1 text-xs font-semibold py-2 rounded-lg border cursor-pointer transition ${condition === c ? 'border-ink text-ink bg-white' : 'border-border text-muted bg-surface hover:text-ink'}`}
                >
                  {CONDITION_LABEL[c]}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-muted/70 mt-1.5">
              Leave as-is to keep the current condition.
            </p>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-muted mb-1.5">
              Return note (optional)
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="e.g. returned, minor scratch on lid"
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
            disabled={ret.isPending}
            className="text-sm bg-ink text-white px-4 py-2 rounded-lg hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {ret.isPending ? 'Returning…' : 'Mark returned'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
