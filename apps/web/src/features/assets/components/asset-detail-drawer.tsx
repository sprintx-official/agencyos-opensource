import { Modal } from '@/shared/components/modal'
import { useState } from 'react'
import { toast } from 'sonner'
import { ConfirmModal } from '@/shared/components/checklist'
import { extractErrorMessage } from '@/shared/lib/api'
import { useAsset, useSetServiceState } from '../api'
import type { AssetServiceState } from '../types'
import { CONDITION_LABEL, CONDITION_TONE, assetTypeLabel, formatDate } from './asset-helpers'
import { AssetServiceStatePopover } from './asset-service-state-popover'
import { AssetTypeIcon } from './asset-type-icon'
import { AssetHistoryTimeline } from './asset-history-timeline'
import { AssetFormDialog } from './asset-form-dialog'
import { AssignAssetDialog } from './assign-asset-dialog'
import { ReturnAssetDialog } from './return-asset-dialog'
import { DeleteAssetDialog } from './delete-asset-dialog'

const SERIF = { fontFamily: "'Instrument Serif', Georgia, serif" }

function MiniCell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="bg-white px-3.5 py-3">
      <div className="text-[9.5px] font-semibold uppercase tracking-wide text-muted/70">
        {label}
      </div>
      <div className="text-[13px] font-medium text-ink mt-1">{children}</div>
    </div>
  )
}

function AssetGallery({
  images,
}: {
  images: Array<{ id: string; url: string | null; fileName: string }>
}) {
  if (images.length === 0) {
    return <div className="text-sm text-muted">No images attached.</div>
  }

  return (
    <div className="grid grid-cols-2 gap-3">
      {images.map((image) => (
        <a
          key={image.id}
          href={image.url ?? '#'}
          target="_blank"
          rel="noreferrer"
          className="border border-border rounded-xl overflow-hidden bg-surface"
        >
          <div className="aspect-[4/3] bg-warm">
            {image.url ? (
              <img src={image.url} alt={image.fileName} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full grid place-items-center text-xs text-muted">
                No preview
              </div>
            )}
          </div>
          <div className="px-3 py-2 text-xs text-ink truncate">{image.fileName}</div>
        </a>
      ))}
    </div>
  )
}

export function AssetDetailDrawer({ assetId, onClose }: { assetId: string; onClose: () => void }) {
  const { data: asset, isLoading } = useAsset(assetId)
  const setServiceState = useSetServiceState()

  const [editOpen, setEditOpen] = useState(false)
  const [assignOpen, setAssignOpen] = useState(false)
  const [returnOpen, setReturnOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [confirm, setConfirm] = useState<'IN_REPAIR' | 'RETIRED' | null>(null)

  const overlayOpen = editOpen || assignOpen || returnOpen || deleteOpen || confirm !== null

  const assigned = !!asset?.currentAssigneeId
  const canAssign = asset?.status === 'AVAILABLE'

  async function applyServiceState(state: AssetServiceState) {
    if (!asset) return false
    try {
      await setServiceState.mutateAsync({ id: asset.id, state })
      toast.success(
        state === 'IN_REPAIR'
          ? 'Marked in repair'
          : state === 'RETIRED'
            ? 'Asset retired'
            : 'Back to active',
      )
      return true
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Update failed'))
      return false
    }
  }

  return (
    <>
      {
        <Modal
          open
          onClose={onClose}
          closeOnEscape={!overlayOpen}
          unstyled
          ariaLabel="Asset detail"
          className="fixed inset-0 flex justify-end bg-ink/20"
        >
          <aside className="fixed inset-y-0 right-0 w-full sm:w-115 max-w-full z-60 bg-white border-l border-border shadow-xl flex flex-col overflow-hidden animate-slide-in-right pt-[env(safe-area-inset-top,0px)]">
            <div className="px-5 pt-4 pb-4 border-b border-border shrink-0">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-muted/60">
                  Asset detail
                </span>
                <div className="flex items-center gap-1">
                  {asset && !assigned && (
                    <button
                      data-manage="assets"
                      type="button"
                      onClick={() => setDeleteOpen(true)}
                      title="Delete asset"
                      aria-label="Delete asset"
                      className="p-1.5 text-muted hover:text-red-600 hover:bg-red-50 rounded-md cursor-pointer transition-colors"
                    >
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="w-4 h-4"
                      >
                        <path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M6 6v13a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V6" />
                      </svg>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close"
                    className="p-1.5 text-muted hover:text-ink hover:bg-surface rounded-md cursor-pointer transition-colors"
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="w-4 h-4"
                    >
                      <path d="M6 18 18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>

              {asset && (
                <div className="flex items-start gap-3">
                  <span className="w-12 h-12 rounded-xl bg-warm grid place-items-center text-muted shrink-0">
                    <AssetTypeIcon type={asset.type} className="w-6 h-6" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-xl text-ink line-clamp-2 wrap-break-word" style={SERIF}>
                      {asset.name}
                    </h2>
                    <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                      <span className="inline-flex items-center rounded px-2 py-0.5 text-[11px] font-medium bg-warm text-muted">
                        {assetTypeLabel(asset.type)}
                      </span>
                      <AssetServiceStatePopover
                        asset={asset}
                        onMarkRepair={() => setConfirm('IN_REPAIR')}
                        onRetire={() => setConfirm('RETIRED')}
                        onClearRepair={() => applyServiceState('NONE')}
                        onRestore={() => applyServiceState('NONE')}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-5">
              {isLoading || !asset ? (
                <div className="text-sm text-muted py-10 text-center">Loading…</div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-px bg-border border border-border rounded-xl overflow-hidden mb-6">
                    <MiniCell label="Serial">
                      {asset.serial ? (
                        <span className="tabular-nums text-muted">{asset.serial}</span>
                      ) : (
                        <span className="text-muted/60 italic">—</span>
                      )}
                    </MiniCell>
                    <MiniCell label="Condition">
                      <span
                        className={`inline-flex items-center rounded px-2 py-0.5 text-[11px] font-semibold ${CONDITION_TONE[asset.condition]}`}
                      >
                        {CONDITION_LABEL[asset.condition]}
                      </span>
                    </MiniCell>
                    <MiniCell label="Purchase date">
                      {asset.purchaseDate ? formatDate(asset.purchaseDate) : '—'}
                    </MiniCell>
                    <MiniCell label="Service state">
                      {asset.serviceState === 'NONE'
                        ? 'None'
                        : asset.serviceState === 'IN_REPAIR'
                          ? 'In repair'
                          : 'Retired'}
                    </MiniCell>
                  </div>

                  <div className="space-y-2 mb-6">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-ink">
                      Specifications
                    </h3>
                    <div className="text-sm text-ink whitespace-pre-wrap rounded-xl border border-border bg-surface px-4 py-3">
                      {asset.specifications?.trim() || 'No specifications added.'}
                    </div>
                  </div>

                  <div className="space-y-2 mb-6">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-ink">
                      Images
                    </h3>
                    <AssetGallery images={asset.images} />
                  </div>

                  <div className="flex items-baseline gap-3 mb-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-ink">
                      Assignment history
                    </h3>
                    <span className="ml-auto text-[11px] text-muted/70 font-semibold">
                      {asset.assignments.length}{' '}
                      {asset.assignments.length === 1 ? 'entry' : 'entries'}
                    </span>
                  </div>

                  <AssetHistoryTimeline assignments={asset.assignments} />
                </>
              )}
            </div>

            {asset && (
              <div className="px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] border-t border-border bg-surface flex gap-2 shrink-0">
                {assigned ? (
                  <button
                    data-manage="assets"
                    type="button"
                    onClick={() => setReturnOpen(true)}
                    className="flex-1 text-sm bg-ink text-white rounded-lg px-3 py-2 hover:opacity-90 cursor-pointer"
                  >
                    Unassign
                  </button>
                ) : (
                  <button
                    data-manage="assets"
                    type="button"
                    onClick={() => setAssignOpen(true)}
                    disabled={!canAssign}
                    className="flex-1 text-sm bg-ink text-white rounded-lg px-3 py-2 hover:opacity-90 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Assign
                  </button>
                )}
                <button
                  data-manage="assets"
                  type="button"
                  onClick={() => setEditOpen(true)}
                  className="flex-1 text-sm text-ink border border-border rounded-lg px-3 py-2 hover:bg-warm cursor-pointer"
                >
                  Edit
                </button>
              </div>
            )}
          </aside>
        </Modal>
      }

      <AssetFormDialog open={editOpen} onClose={() => setEditOpen(false)} asset={asset ?? null} />
      <AssignAssetDialog
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        asset={asset ?? null}
      />
      <ReturnAssetDialog
        open={returnOpen}
        onClose={() => setReturnOpen(false)}
        asset={asset ?? null}
      />
      <DeleteAssetDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        asset={asset ?? null}
        onDeleted={onClose}
      />
      <ConfirmModal
        open={confirm === 'IN_REPAIR'}
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          if (await applyServiceState('IN_REPAIR')) setConfirm(null)
        }}
        pending={setServiceState.isPending}
        title="Mark in repair?"
        message="The asset stays assigned to its current holder; its status shows In repair until you set it back to active."
        confirmLabel="Mark in repair"
      />
      <ConfirmModal
        open={confirm === 'RETIRED'}
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          if (await applyServiceState('RETIRED')) setConfirm(null)
        }}
        pending={setServiceState.isPending}
        title="Retire asset?"
        message="Retiring marks the asset end-of-life and removes it from the active list. Any active assignment is automatically returned."
        confirmLabel="Retire"
        danger
      />
    </>
  )
}
