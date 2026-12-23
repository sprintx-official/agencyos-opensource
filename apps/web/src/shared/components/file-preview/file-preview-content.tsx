import { useEffect, useState } from 'react'
import { DocxViewer } from './docx-viewer'
import { getFilePreviewKind, type PreviewFile } from './file-preview-types'
import { PdfPreview, type PdfPreviewControls } from './pdf-preview'
import { MarkdownPreviewSurface } from './markdown-preview-surface'

interface FilePreviewContentProps {
  file: PreviewFile
  onDownload?: () => void
  onReady?: () => void
  onError?: () => void
  layout?: 'overlay' | 'contained' | 'fullscreen'
  pdfControls?: PdfPreviewControls
}

export function FilePreviewContent({
  file,
  onDownload,
  onReady,
  onError,
  layout = 'overlay',
  pdfControls,
}: FilePreviewContentProps) {
  const kind = getFilePreviewKind(file)
  const contained = layout === 'contained'
  const fullscreen = layout === 'fullscreen'

  if (kind === 'docx') {
    return (
      <div
        className={
          fullscreen
            ? 'h-full w-full overflow-hidden'
            : contained
              ? 'h-[70vh] w-full overflow-hidden rounded-lg'
              : 'h-[85vh] w-[80vw] overflow-hidden rounded-lg'
        }
      >
        <DocxViewer file={file} onDownload={onDownload} onReady={onReady} onError={onError} />
      </div>
    )
  }
  if (kind === 'image') {
    return (
      <img
        src={file.url}
        alt={file.fileName}
        className={`${fullscreen ? 'max-h-full' : contained ? 'max-h-[70vh]' : 'max-h-[85vh]'} max-w-full rounded object-contain`}
      />
    )
  }
  if (kind === 'pdf') {
    return (
      <div
        className={`${fullscreen ? 'h-full w-full' : contained ? 'h-[70vh] w-full' : 'h-[85vh] w-[80vw]'} min-h-0 overflow-hidden rounded bg-[#242424]`}
      >
        <PdfPreview
          key={`${file.fileId}:${file.url}`}
          file={file}
          controls={pdfControls}
          onReady={onReady}
          onError={onError}
        />
      </div>
    )
  }
  if (kind === 'video') {
    return (
      <video
        src={file.url}
        aria-label="Video preview"
        controls
        className={`${fullscreen ? 'max-h-full' : contained ? 'max-h-[70vh]' : 'max-h-[85vh]'} max-w-full rounded`}
      />
    )
  }
  if (kind === 'audio') return <AudioPreview file={file} />
  if (file.mimeType === 'text/markdown' || file.mimeType === 'text/x-markdown') {
    return (
      <div
        className={`${fullscreen ? 'h-full w-full' : contained ? 'h-[70vh] w-full' : 'h-[85vh] w-[80vw]'} overflow-hidden`}
      >
        <MarkdownPreviewSurface fileId={file.fileId} url={file.isLocal ? file.url : undefined} />
      </div>
    )
  }
  if (kind === 'text')
    return <TextPreview file={file} contained={contained} fullscreen={fullscreen} />
  return <UnsupportedPreview file={file} onDownload={onDownload} />
}

function AudioPreview({ file }: { file: PreviewFile }) {
  return (
    <div className="flex w-full min-w-0 max-w-md flex-col items-center gap-4 rounded-xl bg-white p-4 sm:p-8">
      <FileGlyph className="h-16 w-16 text-muted" />
      <p className="max-w-full break-all text-sm font-medium text-ink">{file.fileName}</p>
      <audio aria-label="Audio preview" src={file.url} controls className="w-full min-w-0" />
    </div>
  )
}

function TextPreview({
  file,
  contained,
  fullscreen,
}: {
  file: PreviewFile
  contained: boolean
  fullscreen: boolean
}) {
  const [content, setContent] = useState<string | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    setContent(null)
    setError(false)
    fetch(file.url, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Text preview failed')
        return response.text()
      })
      .then(setContent)
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === 'AbortError') return
        setError(true)
      })
    return () => controller.abort()
  }, [file.url])

  if (error) return <PreviewMessage>Could not load file content.</PreviewMessage>
  if (content === null) return <PreviewMessage>Loading…</PreviewMessage>
  return (
    <pre
      className={`${fullscreen ? 'h-full w-full' : contained ? 'max-h-[70vh] w-full' : 'max-h-[85vh] w-[80vw]'} overflow-auto whitespace-pre-wrap break-words rounded-lg border border-border bg-warm p-4 font-mono text-sm text-ink`}
    >
      {content}
    </pre>
  )
}

function UnsupportedPreview({ file, onDownload }: FilePreviewContentProps) {
  return (
    <div className="rounded-xl bg-white p-8 text-center">
      <FileGlyph className="mx-auto mb-3 h-16 w-16 text-muted" />
      <p className="mb-1 text-sm font-medium text-ink">{file.fileName}</p>
      <p className="mb-3 text-xs text-muted">This file type cannot be previewed.</p>
      {onDownload ? (
        <button
          type="button"
          onClick={onDownload}
          className="text-xs text-blue-600 hover:underline"
        >
          Download to view
        </button>
      ) : (
        <a
          href={file.url}
          download={file.fileName}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-blue-600 hover:underline"
        >
          Download to view
        </a>
      )}
    </div>
  )
}

function PreviewMessage({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-64 items-center justify-center rounded-xl bg-white px-8 text-sm text-muted">
      {children}
    </div>
  )
}

function FileGlyph({ className }: { className: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1}
        d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
      />
    </svg>
  )
}
