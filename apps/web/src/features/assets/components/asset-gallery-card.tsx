interface AssetGalleryCardProps {
  src: string | null
  label: string
  onRemove: () => void
}

export function AssetGalleryCard({ src, label, onRemove }: AssetGalleryCardProps) {
  return (
    <div className="relative border border-border rounded-xl overflow-hidden bg-surface">
      <div className="aspect-[4/3] bg-warm">
        {src ? (
          <img src={src} alt={label} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full grid place-items-center text-xs text-muted">No preview</div>
        )}
      </div>
      <div className="px-3 py-2 flex items-center gap-2">
        <div className="text-xs text-ink truncate flex-1">{label}</div>
        <button
          data-manage="assets"
          type="button"
          onClick={onRemove}
          className="text-[11px] font-medium text-red-600 hover:text-red-700 cursor-pointer"
        >
          Remove
        </button>
      </div>
    </div>
  )
}
