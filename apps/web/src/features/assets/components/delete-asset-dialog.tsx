import { toast } from 'sonner'
import { Modal } from '@/shared/components/modal/modal'
import { extractErrorMessage } from '@/shared/lib/api'
import { useDeleteAsset } from '../api'
import type { AssetDTO } from '../types'
import { STATUS_LABEL, assetTypeLabel } from './asset-helpers'
import { AssetSummaryCard } from './asset-summary-card'

interface Props {
  open: boolean
  onClose: () => void
  asset: AssetDTO | null
  onDeleted?: () => void
}

export function DeleteAssetDialog({ open, onClose, asset, onDeleted }: Props) {
  const del = useDeleteAsset()

  async function confirm() {
    if (!asset) return
    try {
      await del.mutateAsync(asset.id)
      toast.success('Asset deleted')
      onClose()
      onDeleted?.()
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Delete failed'))
    }
  }

  const sub = asset ? [assetTypeLabel(asset.type), STATUS_LABEL[asset.status]].join(' · ') : ''

  return (
    <Modal open={open} onClose={onClose}>
      <div className="bg-white rounded-2xl border border-border shadow-2xl w-full max-w-md mx-4 sm:mx-0 modal-panel">
        <div className="flex items-start justify-between px-6 pt-6 pb-4 border-b border-border">
          <div>
            <h2
              className="text-2xl text-ink"
              style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
            >
              Delete asset?
            </h2>
            <p className="text-xs text-muted mt-0.5">
              The record is hidden but kept for history. You can’t delete an assigned asset.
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

        <div className="px-6 py-5">{asset && <AssetSummaryCard asset={asset} sub={sub} />}</div>

        <div className="flex items-center justify-between gap-2 px-6 py-4 border-t border-border bg-surface rounded-b-2xl">
          <span className="text-xs text-red-600">This hides it from all lists.</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="text-sm text-muted hover:text-ink px-3 py-1.5 rounded hover:bg-warm cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirm}
              disabled={del.isPending}
              className="text-sm bg-red-600 text-white px-4 py-2 rounded-lg hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {del.isPending ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
