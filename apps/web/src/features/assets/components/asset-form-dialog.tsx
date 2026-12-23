import { SelectMenu } from '@/shared/components/select-menu'
import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Modal } from '@/shared/components/modal/modal'
import { extractErrorMessage } from '@/shared/lib/api'
import {
  ASSET_QUERY_KEY,
  deleteAssetImageRequest,
  useAsset,
  useCreateAsset,
  useUpdateAsset,
  uploadAssetImagesRequest,
} from '../api'
import type { AssetCondition, AssetDTO, AssetImageDTO, AssetType } from '../types'
import { ASSET_TYPE_ORDER, assetTypeLabel, CONDITION_LABEL, CONDITION_ORDER } from './asset-helpers'
import { AssetGalleryCard } from './asset-gallery-card'
import { syncAssetImages } from './sync-asset-images'

const CONDITION_SELECT_OPTIONS = CONDITION_ORDER.map((c) => ({
  value: c,
  label: CONDITION_LABEL[c],
}))

interface Props {
  open: boolean
  onClose: () => void
  asset?: AssetDTO | null
  assetTypes?: AssetType[]
  onSavedType?: (type: AssetType) => void
}

interface PendingImage {
  id: string
  file: File
  previewUrl: string
}

const LABEL = 'block text-[11px] font-semibold uppercase tracking-wide text-muted mb-1.5'
const INPUT =
  'w-full border border-border rounded-lg px-3 py-2.5 text-sm bg-surface focus:outline-none focus:ring-1 focus:ring-accent'

export function AssetFormDialog({ open, ...props }: Props) {
  if (!open) return null
  return <AssetFormBody key={props.asset?.id ?? 'new'} {...props} />
}

function AssetFormBody({ onClose, asset, assetTypes = [], onSavedType }: Omit<Props, 'open'>) {
  const isEdit = !!asset
  const [name, setName] = useState(asset?.name ?? '')
  const [type, setType] = useState<AssetType>(asset?.type ?? 'LAPTOP')
  const [customTypeOpen, setCustomTypeOpen] = useState(false)
  const [customType, setCustomType] = useState('')
  const [condition, setCondition] = useState<AssetCondition>(asset?.condition ?? 'GOOD')
  const [serial, setSerial] = useState(asset?.serial ?? '')
  const [purchaseDate, setPurchaseDate] = useState(
    asset?.purchaseDate ? asset.purchaseDate.slice(0, 10) : '',
  )
  const [specifications, setSpecifications] = useState(asset?.specifications ?? '')
  const [notes, setNotes] = useState(asset?.notes ?? '')
  const [existingImages, setExistingImages] = useState<AssetImageDTO[]>([])
  const [removedImageIds, setRemovedImageIds] = useState<string[]>([])
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([])

  const qc = useQueryClient()
  const { data: detailAsset } = useAsset(asset?.id)
  const create = useCreateAsset()
  const update = useUpdateAsset()
  const pending = create.isPending || update.isPending
  const imagesLoadedRef = useRef(false)

  const pendingImagesRef = useRef(pendingImages)
  useEffect(() => {
    pendingImagesRef.current = pendingImages
  })

  useEffect(() => {
    return () => pendingImagesRef.current.forEach((image) => URL.revokeObjectURL(image.previewUrl))
  }, [])

  useEffect(() => {
    if (imagesLoadedRef.current || !detailAsset) return
    setExistingImages(detailAsset.images)
    imagesLoadedRef.current = true
  }, [detailAsset])

  function appendFiles(files: FileList | null) {
    if (!files || files.length === 0) return
    const next = Array.from(files)
      .filter((file) => file.type.startsWith('image/'))
      .map((file) => ({
        id: crypto.randomUUID(),
        file,
        previewUrl: URL.createObjectURL(file),
      }))
    setPendingImages((images) => [...images, ...next])
  }

  function removePendingImage(id: string) {
    setPendingImages((images) =>
      images.filter((image) => {
        if (image.id === id) URL.revokeObjectURL(image.previewUrl)
        return image.id !== id
      }),
    )
  }

  function removeExistingImage(id: string) {
    setRemovedImageIds((ids) => [...ids, id])
    setExistingImages((images) => images.filter((image) => image.id !== id))
  }

  const typeOptions = useMemo(() => {
    return Array.from(new Set([...ASSET_TYPE_ORDER, ...assetTypes, type].filter(Boolean)))
  }, [assetTypes, type])
  const typeSelectOptions = useMemo(
    () => typeOptions.map((t) => ({ value: t, label: assetTypeLabel(t) })),
    [typeOptions],
  )

  function applyCustomType() {
    const next = customType.trim()
    if (!next) {
      toast.error('Enter an asset type')
      return
    }
    setType(next)
    setCustomTypeOpen(false)
    setCustomType('')
  }

  async function submit() {
    const selectedType = customTypeOpen && customType.trim() ? customType.trim() : type.trim()
    if (!name.trim()) {
      toast.error('Enter an asset name')
      return
    }
    if (!selectedType) {
      toast.error('Enter an asset type')
      return
    }
    const body = {
      name: name.trim(),
      type: selectedType,
      condition,
      serial: serial.trim() || undefined,
      purchaseDate: purchaseDate || undefined,
      specifications: specifications.trim() || undefined,
      notes: notes.trim() || undefined,
    }
    try {
      const saved = isEdit
        ? await update.mutateAsync({ id: asset!.id, body })
        : await create.mutateAsync(body)

      await syncAssetImages({
        assetId: saved.id,
        removedImageIds,
        pendingFiles: pendingImages.map((image) => image.file),
        deleteImage: (imageId) => deleteAssetImageRequest(saved.id, imageId),
        uploadImages: uploadAssetImagesRequest,
        invalidateAssets: () => qc.invalidateQueries({ queryKey: ASSET_QUERY_KEY }),
      })

      toast.success(isEdit ? 'Asset updated' : 'Asset added')
      onSavedType?.(body.type)
      onClose()
    } catch (err) {
      toast.error(extractErrorMessage(err, isEdit ? 'Update failed' : 'Could not add asset'))
    }
  }

  return (
    <Modal open onClose={onClose}>
      <div className="bg-white rounded-2xl border border-border shadow-2xl w-full max-w-xl mx-4 sm:mx-0 modal-panel">
        <div className="flex items-start justify-between px-6 pt-6 pb-4 border-b border-border">
          <div>
            <h2
              className="text-2xl text-ink"
              style={{ fontFamily: "'Instrument Serif', Georgia, serif" }}
            >
              {isEdit ? 'Edit asset' : 'Add asset'}
            </h2>
            <p className="text-xs text-muted mt-0.5">
              {isEdit
                ? 'Update the details for this company asset.'
                : 'Register a company asset so it can be tracked and assigned.'}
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
          <div>
            <label className={LABEL}>Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={160}
              placeholder='e.g. MacBook Pro 16"'
              className={INPUT}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between gap-3 mb-1.5">
                <label className={`${LABEL} mb-0`}>Type</label>
                <button
                  type="button"
                  onClick={() => setCustomTypeOpen(true)}
                  className="text-[11px] font-semibold text-accent hover:text-accent/80 cursor-pointer"
                >
                  + Add new type
                </button>
              </div>
              <SelectMenu
                ariaLabel="Type"
                value={type}
                options={typeSelectOptions}
                onChange={(v) => {
                  setType(v)
                  setCustomTypeOpen(false)
                }}
                className="w-full"
              />
              {customTypeOpen && (
                <div className="flex items-center gap-2 mt-2">
                  <input
                    value={customType}
                    onChange={(e) => setCustomType(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        applyCustomType()
                      }
                    }}
                    maxLength={80}
                    placeholder="e.g. Furniture"
                    className={INPUT}
                  />
                  <button
                    type="button"
                    onClick={applyCustomType}
                    className="text-xs bg-ink text-white rounded-lg px-3 py-2.5 hover:opacity-90 cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              )}
            </div>
            <div>
              <label className={LABEL}>Condition</label>
              <SelectMenu
                ariaLabel="Condition"
                value={condition}
                options={CONDITION_SELECT_OPTIONS}
                onChange={setCondition}
                className="w-full"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={LABEL}>Serial number (optional)</label>
              <input value={serial} onChange={(e) => setSerial(e.target.value)} className={INPUT} />
              <p className="text-[11px] text-muted/70 mt-1.5">Must be unique if provided.</p>
            </div>
            <div>
              <label className={LABEL}>Purchase date (optional)</label>
              <DateInput
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className={INPUT}
              />
            </div>
          </div>

          <div>
            <label className={LABEL}>Specifications (optional)</label>
            <textarea
              value={specifications}
              onChange={(e) => setSpecifications(e.target.value)}
              rows={3}
              placeholder="CPU, RAM, battery health, accessories, or any technical notes."
              className={`${INPUT} resize-y min-h-20`}
            />
          </div>

          <div>
            <label className={LABEL}>Notes (optional)</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Anything worth recording…"
              className={`${INPUT} resize-y min-h-16`}
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <label className={LABEL}>Images (optional)</label>
              <label className="text-xs font-medium text-accent cursor-pointer">
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => {
                    appendFiles(e.target.files)
                    e.currentTarget.value = ''
                  }}
                  className="hidden"
                />
                Add images
              </label>
            </div>

            {existingImages.length === 0 && pendingImages.length === 0 ? (
              <div className="border border-dashed border-border rounded-xl px-4 py-6 text-sm text-muted text-center">
                Upload photos of the asset, box, or serial sticker.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {existingImages.map((image) => (
                  <AssetGalleryCard
                    key={image.id}
                    src={image.url}
                    label={image.fileName}
                    onRemove={() => removeExistingImage(image.id)}
                  />
                ))}
                {pendingImages.map((image) => (
                  <AssetGalleryCard
                    key={image.id}
                    src={image.previewUrl}
                    label={image.file.name}
                    onRemove={() => removePendingImage(image.id)}
                  />
                ))}
              </div>
            )}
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
            disabled={pending}
            className="text-sm bg-ink text-white px-4 py-2 rounded-lg hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {pending ? 'Saving…' : 'Save asset'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
