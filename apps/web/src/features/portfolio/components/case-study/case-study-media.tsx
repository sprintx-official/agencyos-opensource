import { useState } from 'react'
import { toast } from 'sonner'
import { ArrowDown, ArrowUp, Image, Trash2 } from 'lucide-react'
import type { PortfolioAsset, PortfolioAssetRole } from '@agencyos/types'
import { inputClass, SectionCard } from './case-study-fields'

export interface MediaHandlers {
  onUpload: (role: PortfolioAssetRole, file: File, altText: string) => void
  onUpdateAlt: (assetId: string, altText: string) => void
  onDelete: (assetId: string) => void
  onReorder: (assetIds: string[]) => void
}

const slots: Array<{ role: PortfolioAssetRole; label: string }> = [
  { role: 'HERO_IMAGE', label: 'Hero image' },
  { role: 'FEATURE', label: 'Feature image' },
  { role: 'UI_KIT', label: 'UI kit' },
  { role: 'QUOTE_PHOTO', label: 'Quote photo' },
]

function Thumb({ asset }: { asset?: PortfolioAsset }) {
  return asset ? (
    <img
      alt={asset.altText ?? ''}
      className="h-28 w-full rounded-md bg-[#f7f7f4] object-contain"
      src={asset.url}
    />
  ) : (
    <div className="flex h-28 w-full items-center justify-center rounded-md bg-[#f7f7f4] text-muted">
      <Image aria-hidden="true" size={28} strokeWidth={1.5} />
    </div>
  )
}

function AltEditor({
  asset,
  label,
  disabled,
  onUpdateAlt,
}: {
  asset: PortfolioAsset
  label: string
  disabled: boolean
  onUpdateAlt: MediaHandlers['onUpdateAlt']
}) {
  const [alt, setAlt] = useState(asset.altText ?? '')
  const changed = alt.trim() !== (asset.altText ?? '')
  return (
    <div className="flex gap-2">
      <input
        aria-label={`${label} alt text`}
        className={inputClass}
        onChange={(event) => setAlt(event.target.value)}
        placeholder="Describe the image"
        value={alt}
      />
      <button
        className="shrink-0 rounded-lg border px-2.5 text-xs disabled:opacity-40"
        disabled={disabled || !changed || !alt.trim()}
        onClick={() => onUpdateAlt(asset.id, alt.trim())}
        type="button"
      >
        Save alt
      </button>
    </div>
  )
}

function UploadControl({
  id,
  label,
  disabled,
  onFile,
}: {
  id: string
  label: string
  disabled: boolean
  onFile: (file: File, altText: string) => void
}) {
  const [alt, setAlt] = useState('')
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        aria-label={`${label} new alt text`}
        className={`${inputClass} min-w-0 flex-1`}
        onChange={(event) => setAlt(event.target.value)}
        placeholder="Alt text (required)"
        value={alt}
      />
      <label
        aria-disabled={disabled}
        className="inline-flex cursor-pointer items-center rounded-md bg-ink px-2.5 py-1.5 text-xs font-medium text-white aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
        htmlFor={id}
      >
        {label}
      </label>
      <input
        accept="image/*"
        className="hidden"
        disabled={disabled}
        id={id}
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (!file) return
          if (!alt.trim()) {
            toast.error('Add alt text before uploading')
            return
          }
          onFile(file, alt.trim())
          setAlt('')
        }}
        type="file"
      />
    </div>
  )
}

export function CaseStudyMedia({
  assets,
  disabled,
  handlers,
}: {
  assets: PortfolioAsset[]
  disabled: boolean
  handlers: MediaHandlers
}) {
  const gallery = assets
    .filter((asset) => asset.role === 'GALLERY')
    .sort((a, b) => a.position - b.position)

  function move(index: number, to: number) {
    if (to < 0 || to >= gallery.length) return
    const ids = gallery.map(({ id }) => id)
    const [moved] = ids.splice(index, 1)
    ids.splice(to, 0, moved)
    handlers.onReorder(ids)
  }

  return (
    <SectionCard
      title="Case-study images"
      description="Every image needs alt text. Gallery images show in the order below."
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {slots.map(({ role, label }) => {
          const asset = assets.find((candidate) => candidate.role === role)
          return (
            <div className="space-y-2 rounded-lg border border-[#e5e5e1] p-3 text-sm" key={role}>
              <span className="block font-medium">{label}</span>
              <Thumb asset={asset} />
              {asset && (
                <AltEditor
                  asset={asset}
                  disabled={disabled}
                  key={asset.id}
                  label={label}
                  onUpdateAlt={handlers.onUpdateAlt}
                />
              )}
              <UploadControl
                disabled={disabled}
                id={`case-study-asset-${role.toLowerCase()}`}
                label={asset ? 'Replace' : 'Upload'}
                onFile={(file, alt) => handlers.onUpload(role, file, alt)}
              />
            </div>
          )
        })}
      </div>

      <div className="space-y-2">
        <span className="text-sm font-medium text-[#353530]">Gallery</span>
        {gallery.length === 0 && <p className="text-xs text-muted">No gallery images yet.</p>}
        {gallery.map((asset, index) => (
          <div
            className="flex gap-3 rounded-lg bg-[#fafaf7] p-3"
            data-testid="gallery-row"
            key={asset.id}
          >
            <div className="w-36 shrink-0">
              <Thumb asset={asset} />
            </div>
            <div className="min-w-0 flex-1">
              <AltEditor
                asset={asset}
                disabled={disabled}
                key={`${asset.id}:${asset.altText}`}
                label={`Gallery ${index + 1}`}
                onUpdateAlt={handlers.onUpdateAlt}
              />
            </div>
            <div className="flex shrink-0 flex-col gap-1">
              <button
                aria-label={`Move gallery ${index + 1} up`}
                className="rounded p-1 text-muted hover:text-ink disabled:opacity-30"
                disabled={disabled || index === 0}
                onClick={() => move(index, index - 1)}
                type="button"
              >
                <ArrowUp size={14} />
              </button>
              <button
                aria-label={`Move gallery ${index + 1} down`}
                className="rounded p-1 text-muted hover:text-ink disabled:opacity-30"
                disabled={disabled || index === gallery.length - 1}
                onClick={() => move(index, index + 1)}
                type="button"
              >
                <ArrowDown size={14} />
              </button>
              <button
                aria-label={`Delete gallery ${index + 1}`}
                className="rounded p-1 text-red-600 disabled:opacity-30"
                disabled={disabled}
                onClick={() => handlers.onDelete(asset.id)}
                type="button"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}
        <UploadControl
          disabled={disabled}
          id="case-study-asset-gallery"
          label="Add gallery image"
          onFile={(file, alt) => handlers.onUpload('GALLERY', file, alt)}
        />
      </div>
    </SectionCard>
  )
}
