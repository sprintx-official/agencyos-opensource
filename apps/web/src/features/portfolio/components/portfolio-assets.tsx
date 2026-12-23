import { FileIcon } from '@/shared/components/file-icon'
import { useEffect, useState } from 'react'
import type { PortfolioAsset, PortfolioAssetRole } from '@agencyos/types'
import { Download, ExternalLink, Image } from 'lucide-react'

const roles: Array<{ role: PortfolioAssetRole; label: string; accept: string }> = [
  { role: 'COVER_IMAGE', label: 'Cover image', accept: 'image/*' },
  { role: 'DARK_LOGO', label: 'Dark logo', accept: 'image/*' },
  { role: 'LIGHT_LOGO', label: 'Light logo', accept: 'image/*' },
  { role: 'CASE_STUDY', label: 'Case study', accept: 'application/pdf,image/*' },
]

function PendingAssetBody({ file }: { file: File }) {
  const isImage = file.type.startsWith('image/')
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!isImage || typeof URL.createObjectURL !== 'function') return
    const objectUrl = URL.createObjectURL(file)
    setPreviewUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [file, isImage])

  if (isImage && previewUrl) {
    return (
      <div className="relative flex h-44 items-center justify-center border-y border-[#e5e5e1] bg-[#f7f7f4] p-3">
        <img alt={file.name} className="h-full w-full object-contain" src={previewUrl} />
        <div className="absolute inset-x-0 bottom-0 bg-black/55 px-2 py-1 text-center">
          <span className="block truncate text-[10px] text-white">{file.name}</span>
          <span className="block text-[10px] text-white/70">Ready to upload when you save</span>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-44 flex-col items-center justify-center gap-2 border-y border-[#e5e5e1] bg-[#f7f7f4] p-3 text-muted">
      <FileIcon fileName={file.name} mimeType={file.type} className="size-9" />
      <span className="max-w-full truncate text-xs">{file.name}</span>
      <span className="text-xs">Ready to upload when you save</span>
    </div>
  )
}

export function PortfolioAssets({
  assets,
  disabled,
  outdated,
  onUpload,
  pendingFiles = {},
  onRemoveFile,
  selectBeforeSave = false,
}: {
  assets: PortfolioAsset[]
  disabled: boolean
  outdated: boolean
  onUpload?: (role: PortfolioAssetRole, file: File) => void
  pendingFiles?: Partial<Record<PortfolioAssetRole, File>>
  onRemoveFile?: (role: PortfolioAssetRole) => void
  selectBeforeSave?: boolean
}) {
  return (
    <section className="space-y-4 rounded-xl border border-[#e5e5e1] bg-white p-5">
      <div>
        <h2 className="font-semibold">Design attachments</h2>
        <p className="mt-1 text-sm text-muted">
          Upload the designer-produced files after the canonical text is ready.
        </p>
      </div>
      {outdated && (
        <div className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Case study needs refresh
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {roles.map(({ role, label, accept }) => {
          const pendingFile = pendingFiles[role]
          const asset = assets.find((candidate) => candidate.role === role)
          const inputId = `portfolio-asset-${role.toLowerCase()}`
          const isImage = asset?.mimeType.startsWith('image/') ?? false

          return (
            <div className="overflow-hidden rounded-lg border border-[#e5e5e1] text-sm" key={role}>
              <div className="p-3">
                <span className="block font-medium">{label}</span>
                <span className="mt-1 block truncate text-xs text-muted">
                  {pendingFile?.name ?? asset?.fileName ?? 'Not uploaded'}
                </span>
              </div>

              {pendingFile ? (
                <PendingAssetBody file={pendingFile} />
              ) : asset && isImage ? (
                <a
                  aria-label={`Preview ${label}`}
                  className="flex h-44 items-center justify-center border-y border-[#e5e5e1] bg-[#f7f7f4] p-3"
                  href={asset.url}
                  rel="noreferrer"
                  target="_blank"
                >
                  <img
                    alt={asset.altText ?? `${label} preview`}
                    className="h-full w-full object-contain"
                    src={asset.url}
                  />
                </a>
              ) : asset ? (
                <div className="flex h-44 flex-col items-center justify-center gap-2 border-y border-[#e5e5e1] bg-[#f7f7f4] p-3 text-muted">
                  <FileIcon
                    fileName={asset.fileName}
                    mimeType={asset.mimeType}
                    className="size-9"
                  />
                  <span className="max-w-full truncate text-xs">{asset.fileName}</span>
                </div>
              ) : (
                <div className="flex h-44 flex-col items-center justify-center gap-2 border-y border-[#e5e5e1] bg-[#f7f7f4] p-3 text-muted">
                  <Image aria-hidden="true" size={36} strokeWidth={1.5} />
                  <span className="text-xs">No file uploaded</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 p-3">
                {asset && (
                  <>
                    <a
                      aria-label={`Open ${label}`}
                      className="inline-flex items-center gap-1 rounded-md border border-[#d8d8d3] px-2.5 py-1.5 text-xs font-medium hover:bg-[#f7f7f4]"
                      href={asset.url}
                      rel="noreferrer"
                      target="_blank"
                    >
                      <ExternalLink aria-hidden="true" size={13} />
                      Open
                    </a>
                    <a
                      aria-label={`Download ${label}`}
                      className="inline-flex items-center gap-1 rounded-md border border-[#d8d8d3] px-2.5 py-1.5 text-xs font-medium hover:bg-[#f7f7f4]"
                      download={asset.fileName}
                      href={asset.url}
                    >
                      <Download aria-hidden="true" size={13} />
                      Download
                    </a>
                  </>
                )}
                <label
                  className="inline-flex cursor-pointer items-center rounded-md bg-ink px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-black aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
                  aria-disabled={disabled}
                  htmlFor={inputId}
                >
                  {asset || pendingFile ? 'Replace file' : 'Upload file'}
                </label>
                <input
                  accept={accept}
                  className="hidden"
                  disabled={disabled}
                  id={inputId}
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    if (file) onUpload?.(role, file)
                    event.target.value = ''
                  }}
                  type="file"
                />
                {pendingFile && onRemoveFile && (
                  <button
                    aria-label={`Remove selected ${label}`}
                    className="text-xs text-muted hover:text-ink disabled:opacity-50"
                    disabled={disabled}
                    onClick={() => onRemoveFile(role)}
                    type="button"
                  >
                    Remove selection
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
      {(selectBeforeSave || Object.keys(pendingFiles).length > 0) && (
        <p className="text-xs text-muted">
          Selected files upload when you save the portfolio. Save again to retry a failed upload.
        </p>
      )}
    </section>
  )
}
