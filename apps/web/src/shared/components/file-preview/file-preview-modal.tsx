import { FileIcon } from '@/shared/components/file-icon'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Modal } from '@/shared/components/modal'
import { copyImageWithFeedback } from '@/shared/components/file-preview/copy-image-to-clipboard'
import { FilePreviewContent } from './file-preview-content'
import { getFilePreviewKind } from '@/shared/components/file-preview/file-preview-types'
import { PdfPreviewToolbar } from './pdf-preview-toolbar'
import { handlePdfPreviewKey } from './pdf-preview-keyboard'
import type { PreviewFile } from './file-preview-types'

interface FilePreviewModalProps {
  files: PreviewFile[]
  initialIndex: number
  onClose: () => void
}

function IconButton({
  children,
  label,
  onClick,
  disabled,
}: {
  children: React.ReactNode
  label: string
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="rounded-lg p-2 text-white/70 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-40"
    >
      {children}
    </button>
  )
}

function DownloadIcon() {
  return (
    <svg className="size-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
      />
    </svg>
  )
}

export function PreviewActions({
  file,
  copying,
  onCopy,
  onClose,
}: {
  file: PreviewFile
  copying: boolean
  onCopy: () => void
  onClose: () => void
}) {
  return (
    <div className="flex items-center gap-1">
      {file.mimeType.startsWith('image/') && file.canCopyImage !== false && (
        <IconButton label="Copy image" onClick={onCopy} disabled={copying}>
          <svg className="size-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <rect x="8" y="8" width="12" height="12" rx="2" strokeWidth="2" />
            <path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2" strokeWidth="2" />
          </svg>
        </IconButton>
      )}
      <a
        href={file.url}
        download={file.fileName}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-lg p-2 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
        title="Download"
        aria-label="Download"
      >
        <DownloadIcon />
      </a>
      <a
        href={file.url}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-lg p-2 text-white/70 transition-colors hover:bg-white/10 hover:text-white"
        title="Open in new tab"
        aria-label="Open in new tab"
      >
        <svg className="size-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M14 3h7v7m0-7L10 14m8 0v5a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h5"
          />
        </svg>
      </a>
      <IconButton label="Close" onClick={onClose}>
        <svg className="size-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M6 18L18 6M6 6l12 12"
          />
        </svg>
      </IconButton>
    </div>
  )
}

function PreviewSurface({
  file,
  pdfPage,
  pdfScale,
  imageScale,
  onPdfPageCountChange,
  onPdfVisiblePageChange,
}: {
  file: PreviewFile
  pdfPage: number
  pdfScale: number
  imageScale: number
  onPdfPageCountChange: (pageCount: number) => void
  onPdfVisiblePageChange: (page: number) => void
}) {
  if (file.mimeType.startsWith('image/')) {
    return (
      <img
        src={file.url}
        alt={file.fileName}
        className="max-h-full max-w-full rounded object-contain shadow-2xl transition-transform"
        style={{ transform: `scale(${imageScale})` }}
      />
    )
  }
  return (
    <FilePreviewContent
      file={file}
      layout="fullscreen"
      onDownload={() => window.open(file.url, '_blank', 'noopener,noreferrer')}
      pdfControls={{
        page: pdfPage,
        scale: pdfScale,
        onPageCountChange: onPdfPageCountChange,
        onVisiblePageChange: onPdfVisiblePageChange,
      }}
    />
  )
}

function ImagePreviewToolbar({
  scale,
  onScaleChange,
}: {
  scale: number
  onScaleChange: (scale: number) => void
}) {
  return (
    <div className="flex items-center gap-1 rounded-lg bg-[#353535] p-1 text-sm text-white shadow-lg">
      <IconButton
        label="Zoom out"
        onClick={() => onScaleChange(Math.max(0.6, Number((scale - 0.2).toFixed(1))))}
        disabled={scale <= 0.6}
      >
        −
      </IconButton>
      <span className="min-w-12 text-center text-white/80">{Math.round(scale * 100)}%</span>
      <IconButton
        label="Zoom in"
        onClick={() => onScaleChange(Math.min(2, Number((scale + 0.2).toFixed(1))))}
        disabled={scale >= 2}
      >
        +
      </IconButton>
    </div>
  )
}

export function FilePreviewModal({ files, initialIndex, onClose }: FilePreviewModalProps) {
  const previewRef = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(initialIndex)
  const [copying, setCopying] = useState(false)
  const [pdfPage, setPdfPage] = useState(1)
  const [pdfPageCount, setPdfPageCount] = useState<number | null>(null)
  const [pdfScale, setPdfScale] = useState(1)
  const [imageScale, setImageScale] = useState(1)
  const file = files[index]
  const isImage = file.mimeType.startsWith('image/')
  const isPdf = file.mimeType === 'application/pdf'
  const isMarkdown = file.mimeType === 'text/markdown' || file.mimeType === 'text/x-markdown'
  const isDocx = getFilePreviewKind(file) === 'docx'
  const isNativeMedia = file.mimeType.startsWith('video/') || file.mimeType.startsWith('audio/')

  useEffect(() => {
    setPdfPage(1)
    setPdfPageCount(null)
    setPdfScale(1)
    setImageScale(1)
  }, [file.fileId])

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      const dialog = previewRef.current?.closest('[role="dialog"]')
      if (!(event.target instanceof Node) || !dialog?.contains(event.target)) return
      if (event.altKey || event.ctrlKey || event.metaKey) return
      if (
        event.target instanceof HTMLElement &&
        event.target.closest('input, textarea, select, video, audio, [contenteditable="true"]')
      )
        return
      if (isPdf) {
        handlePdfPreviewKey(event, pdfPageCount, setPdfPage, setPdfScale)
        return
      }
      if (event.defaultPrevented || event.shiftKey) return
      if (event.key === 'ArrowLeft' && index > 0) setIndex(index - 1)
      if (event.key === 'ArrowRight' && index < files.length - 1) setIndex(index + 1)
    },
    [index, files.length, isPdf, pdfPageCount],
  )

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  async function handleCopy() {
    if (copying) return
    setCopying(true)
    try {
      await copyImageWithFeedback(file.fileId)
    } finally {
      setCopying(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      ariaLabel={`File preview: ${file.fileName}`}
      trapFocus={!isNativeMedia}
      className="!items-stretch !bg-[#242424] !p-0"
    >
      <div ref={previewRef} className="flex min-h-0 w-full flex-col bg-black text-white">
        <header className="relative z-10 flex h-[72px] shrink-0 items-center justify-between border-b border-white/10 bg-[#242424] px-5 sm:px-8">
          <span className="flex min-w-0 items-center gap-2">
            {isPdf && (
              <FileIcon fileName={file.fileName} mimeType={file.mimeType} className="size-6" />
            )}
            <span className="max-w-[45vw] truncate text-base font-medium sm:max-w-xl">
              {file.fileName}
            </span>
          </span>
          {(isPdf || isImage) && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="pointer-events-auto">
                {isPdf ? (
                  <PdfPreviewToolbar
                    page={pdfPage}
                    pageCount={pdfPageCount}
                    scale={pdfScale}
                    onPageChange={setPdfPage}
                    onScaleChange={setPdfScale}
                  />
                ) : (
                  <ImagePreviewToolbar scale={imageScale} onScaleChange={setImageScale} />
                )}
              </div>
            </div>
          )}
          <div className="flex items-center gap-2">
            <a
              href={file.url}
              download={file.fileName}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-white/85 transition-colors hover:bg-white/10 hover:text-white sm:flex"
            >
              <DownloadIcon />
              Download
            </a>
            <PreviewActions file={file} copying={copying} onCopy={handleCopy} onClose={onClose} />
          </div>
        </header>
        <main
          className={`relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-black ${isPdf || isMarkdown || isDocx ? '' : 'px-4 py-5 sm:px-12 sm:py-8'}`}
        >
          <PreviewSurface
            file={file}
            pdfPage={pdfPage}
            pdfScale={pdfScale}
            imageScale={imageScale}
            onPdfPageCountChange={setPdfPageCount}
            onPdfVisiblePageChange={setPdfPage}
          />
        </main>
      </div>

      {files.length > 1 && (
        <>
          {index > 0 && <GalleryButton direction="previous" onClick={() => setIndex(index - 1)} />}
          {index < files.length - 1 && (
            <GalleryButton direction="next" onClick={() => setIndex(index + 1)} />
          )}
          <div className="absolute bottom-5 z-20 text-xs text-white/60">
            {index + 1} / {files.length}
          </div>
        </>
      )}
    </Modal>
  )
}

function GalleryButton({
  direction,
  onClick,
}: {
  direction: 'previous' | 'next'
  onClick: () => void
}) {
  const previous = direction === 'previous'
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={previous ? 'Previous file' : 'Next file'}
      className={`absolute top-1/2 z-20 -translate-y-1/2 rounded-full p-3 text-white/80 transition-colors hover:bg-white/10 hover:text-white ${previous ? 'left-4' : 'right-4'}`}
    >
      <svg className="size-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d={previous ? 'M15 19l-7-7 7-7' : 'M9 5l7 7-7 7'}
        />
      </svg>
    </button>
  )
}
