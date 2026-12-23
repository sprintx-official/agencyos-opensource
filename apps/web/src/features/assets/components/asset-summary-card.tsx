import type { AssetDTO } from '../types'
import { STATUS_LABEL, assetTypeLabel } from './asset-helpers'
import { AssetTypeIcon } from './asset-type-icon'

export function AssetSummaryCard({ asset, sub }: { asset: AssetDTO; sub?: string }) {
  const fallback = [
    assetTypeLabel(asset.type),
    asset.serial ?? 'No serial',
    STATUS_LABEL[asset.status],
  ].join(' · ')
  return (
    <div className="flex items-center gap-3 bg-surface border border-border rounded-xl px-3.5 py-3">
      <span className="w-9 h-9 rounded-lg bg-warm grid place-items-center text-muted shrink-0">
        <AssetTypeIcon type={asset.type} className="w-4.5 h-4.5" />
      </span>
      <div className="min-w-0">
        <div className="text-sm font-semibold text-ink truncate">{asset.name}</div>
        <div className="text-[11.5px] text-muted/80 truncate">{sub ?? fallback}</div>
      </div>
    </div>
  )
}
