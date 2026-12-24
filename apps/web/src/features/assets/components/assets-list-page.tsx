import { useState } from 'react'
import { toast } from 'sonner'
import { UserAvatar } from '@/shared/components/user-avatar'
import { ConfirmModal } from '@/shared/components/checklist'
import { extractErrorMessage } from '@/shared/lib/api'
import { useAssetsList, useSetServiceState } from '../api'
import type { AssetDTO, AssetServiceState } from '../types'
import { assetTypeLabel, formatDate } from './asset-helpers'
import { AssetStatusPill } from './asset-status-pill'
import { AssetTypeIcon } from './asset-type-icon'
import { AssetContextMenu } from './asset-context-menu'
import { AssetFormDialog } from './asset-form-dialog'
import { AssignAssetDialog } from './assign-asset-dialog'
import { ReturnAssetDialog } from './return-asset-dialog'
import { DeleteAssetDialog } from './delete-asset-dialog'
import { AssetsListFilters } from './assets-list-filters'
import { AssetDetailDrawer } from './asset-detail-drawer'

type Tab = 'active' | 'retired'

const SERIF = { fontFamily: "'Instrument Serif', Georgia, serif" }

function TypeChip({ type }: { type: AssetDTO['type'] }) {
  return (
    <span className="inline-flex items-center rounded px-2 py-0.5 text-xs font-medium bg-warm text-muted">
      {assetTypeLabel(type)}
    </span>
  )
}

function Assignee({ asset }: { asset: AssetDTO }) {
  if (!asset.currentAssigneeId) {
    return <span className="text-xs text-muted/70 italic">— Unassigned</span>
  }
  return (
    <div className="flex items-center gap-2 min-w-0">
      <UserAvatar
        name={asset.currentAssigneeName ?? '—'}
        src={asset.currentAssigneeAvatarUrl}
        size="sm"
      />
      <span className="text-xs font-medium text-ink truncate">{asset.currentAssigneeName}</span>
      {asset.serviceState === 'IN_REPAIR' && (
        <span className="text-[11px] text-tag-amber-text font-semibold whitespace-nowrap">
          · at shop
        </span>
      )}
    </div>
  )
}

export function AssetsListPage() {
  const [tab, setTab] = useState<Tab>('active')
  const [detailId, setDetailId] = useState<string | null>(null)
  const [filters, setFilters] = useState<AssetsListFilters['value']>({})
  const [savedTypes, setSavedTypes] = useState<AssetDTO['type'][]>([])
  const [formOpen, setFormOpen] = useState(false)
  const [editAsset, setEditAsset] = useState<AssetDTO | null>(null)
  const [assignAsset, setAssignAsset] = useState<AssetDTO | null>(null)
  const [returnAsset, setReturnAsset] = useState<AssetDTO | null>(null)
  const [deleteAsset, setDeleteAsset] = useState<AssetDTO | null>(null)
  const [repairAsset, setRepairAsset] = useState<AssetDTO | null>(null)
  const [retireAsset, setRetireAsset] = useState<AssetDTO | null>(null)
  const [menu, setMenu] = useState<{ asset: AssetDTO; pos: { x: number; y: number } } | null>(null)

  const setServiceState = useSetServiceState()

  const { data, isLoading } = useAssetsList({
    retired: tab === 'retired',
    status: tab === 'retired' ? undefined : filters.status,
    type: filters.type,
    assigneeId: filters.assigneeId,
    q: filters.q,
  })
  const rows = data ?? []
  const assetTypes = Array.from(new Set([...rows.map((a) => a.type), ...savedTypes]))

  const tabCls = (t: Tab) =>
    `px-4 py-2 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
      tab === t
        ? 'border-ink text-ink'
        : 'border-transparent text-muted hover:text-ink hover:border-border'
    }`

  function openMenu(e: React.MouseEvent, asset: AssetDTO) {
    e.preventDefault()
    setMenu({ asset, pos: { x: e.clientX, y: e.clientY } })
  }

  async function applyServiceState(asset: AssetDTO, state: AssetServiceState) {
    try {
      await setServiceState.mutateAsync({ id: asset.id, state })
      toast.success(
        state === 'IN_REPAIR'
          ? 'Marked in repair'
          : state === 'RETIRED'
            ? 'Asset retired'
            : 'Repair cleared',
      )
      return true
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Update failed'))
      return false
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl text-ink" style={SERIF}>
            Assets
          </h1>
          <p className="text-sm text-muted mt-0.5">
            Track company equipment and who currently holds it.
          </p>
        </div>
        <button
          data-manage="assets"
          type="button"
          onClick={() => setFormOpen(true)}
          className="bg-accent text-white hover:bg-accent/90 rounded-lg px-4 py-2 text-sm font-medium cursor-pointer shrink-0 self-start sm:self-auto"
        >
          + Add Asset
        </button>
      </div>

      <div className="flex items-center gap-1 border-b border-border">
        <button className={tabCls('active')} onClick={() => setTab('active')}>
          Active
        </button>
        <button className={tabCls('retired')} onClick={() => setTab('retired')}>
          Retired
        </button>
      </div>

      <div className="flex justify-end">
        <AssetsListFilters
          value={filters}
          onChange={setFilters}
          hideStatus={tab === 'retired'}
          assetTypes={assetTypes}
        />
      </div>

      <div className="bg-white border border-border rounded-xl overflow-hidden">
        <div className="overflow-auto max-h-[calc(100dvh-17rem)]">
          <table className="w-full min-w-180">
            <thead>
              <tr className="bg-surface border-b border-border text-left">
                <th className="sticky top-0 z-10 bg-surface px-5 py-3 text-[11px] uppercase tracking-wider font-medium text-muted whitespace-nowrap">
                  Asset
                </th>
                <th className="sticky top-0 z-10 bg-surface px-3 py-3 text-[11px] uppercase tracking-wider font-medium text-muted whitespace-nowrap">
                  Type
                </th>
                <th className="sticky top-0 z-10 bg-surface px-3 py-3 text-[11px] uppercase tracking-wider font-medium text-muted whitespace-nowrap">
                  Serial
                </th>
                <th className="sticky top-0 z-10 bg-surface px-3 py-3 text-[11px] uppercase tracking-wider font-medium text-muted whitespace-nowrap">
                  Status
                </th>
                <th className="sticky top-0 z-10 bg-surface px-5 py-3 text-[11px] uppercase tracking-wider font-medium text-muted whitespace-nowrap">
                  Assignee
                </th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-10 px-5 text-center text-muted text-sm">
                    Loading…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 px-5 text-center text-muted text-sm">
                    {tab === 'retired' ? 'No retired assets.' : 'No assets yet.'}
                  </td>
                </tr>
              ) : (
                rows.map((a) => (
                  <tr
                    key={a.id}
                    onClick={() => setDetailId(a.id)}
                    onContextMenu={(e) => openMenu(e, a)}
                    className="border-b border-border last:border-b-0 hover:bg-warm/30 transition-colors cursor-pointer"
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <span className="w-7.5 h-7.5 rounded-lg bg-warm grid place-items-center text-muted shrink-0 mt-0.5">
                          <AssetTypeIcon type={a.type} className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0 max-w-88">
                          <div className="text-sm font-semibold text-ink line-clamp-2 wrap-break-word">
                            {a.name}
                          </div>
                          <div className="text-[11px] text-muted/80 truncate">
                            {a.purchaseDate
                              ? `Bought ${formatDate(a.purchaseDate)}`
                              : 'No purchase date'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <TypeChip type={a.type} />
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      {a.serial ? (
                        <span className="text-xs text-muted tabular-nums">{a.serial}</span>
                      ) : (
                        <span className="text-xs text-muted/60 italic">—</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <AssetStatusPill status={a.status} />
                    </td>
                    <td className="px-5 py-3">
                      <Assignee asset={a} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {menu && (
        <AssetContextMenu
          asset={menu.asset}
          position={menu.pos}
          onClose={() => setMenu(null)}
          onOpen={() => setDetailId(menu.asset.id)}
          onAssign={() => setAssignAsset(menu.asset)}
          onReturn={() => setReturnAsset(menu.asset)}
          onEdit={() => setEditAsset(menu.asset)}
          onToggleRepair={() =>
            menu.asset.serviceState === 'IN_REPAIR'
              ? applyServiceState(menu.asset, 'NONE')
              : setRepairAsset(menu.asset)
          }
          onRetire={() => setRetireAsset(menu.asset)}
          onDelete={() => setDeleteAsset(menu.asset)}
        />
      )}

      <AssetFormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        assetTypes={assetTypes}
        onSavedType={(nextType) =>
          setSavedTypes((prev) => Array.from(new Set([...prev, nextType])))
        }
      />
      <AssetFormDialog
        open={!!editAsset}
        onClose={() => setEditAsset(null)}
        asset={editAsset}
        assetTypes={assetTypes}
        onSavedType={(nextType) =>
          setSavedTypes((prev) => Array.from(new Set([...prev, nextType])))
        }
      />
      <AssignAssetDialog
        open={!!assignAsset}
        onClose={() => setAssignAsset(null)}
        asset={assignAsset}
      />
      <ReturnAssetDialog
        open={!!returnAsset}
        onClose={() => setReturnAsset(null)}
        asset={returnAsset}
      />
      <DeleteAssetDialog
        open={!!deleteAsset}
        onClose={() => setDeleteAsset(null)}
        asset={deleteAsset}
      />

      <ConfirmModal
        open={!!repairAsset}
        onClose={() => setRepairAsset(null)}
        onConfirm={async () => {
          if (repairAsset && (await applyServiceState(repairAsset, 'IN_REPAIR'))) {
            setRepairAsset(null)
          }
        }}
        pending={setServiceState.isPending}
        title="Mark in repair?"
        message="The asset stays assigned to its current holder; its status shows In repair until you set it back to active."
        confirmLabel="Mark in repair"
      />
      <ConfirmModal
        open={!!retireAsset}
        onClose={() => setRetireAsset(null)}
        onConfirm={async () => {
          if (retireAsset && (await applyServiceState(retireAsset, 'RETIRED'))) {
            setRetireAsset(null)
          }
        }}
        pending={setServiceState.isPending}
        title="Retire asset?"
        message="Retiring marks the asset end-of-life and removes it from the active list. Any active assignment is automatically returned."
        confirmLabel="Retire"
        danger
      />

      {detailId && <AssetDetailDrawer assetId={detailId} onClose={() => setDetailId(null)} />}
    </div>
  )
}
