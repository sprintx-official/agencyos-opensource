import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Document, pdfjs } from 'react-pdf'
import { api } from '@/shared/lib/api'
import { PdfPreviewLoading } from './pdf-preview-loading'
import { PdfPageStack } from './pdf-page-stack'

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString()

interface PdfPreviewSurfaceProps {
  fileId: string
  url?: string
  data?: Blob
  page: number
  scale: number
  onPageCountChange: (pageCount: number) => void
  onVisiblePageChange?: (page: number) => void
  onReady?: () => void
  onError?: () => void
}

export function PdfPreviewSurface({
  fileId,
  url,
  data,
  page,
  scale,
  onPageCountChange,
  onVisiblePageChange,
  onReady,
  onError,
}: PdfPreviewSurfaceProps) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const instructionsId = useId()
  const [pdf, setPdf] = useState<Blob | null>(null)
  const [failed, setFailed] = useState(false)
  const [pageCount, setPageCount] = useState(0)
  const onReadyRef = useRef(onReady)
  const onErrorRef = useRef(onError)
  onReadyRef.current = onReady
  onErrorRef.current = onError
  const handleError = useCallback(() => onErrorRef.current?.(), [])
  const handleReady = useCallback(() => onReadyRef.current?.(), [])
  const handleLoadSuccess = useCallback(
    ({ numPages }: { numPages: number }) => {
      setPageCount(numPages)
      onPageCountChange(numPages)
    },
    [onPageCountChange],
  )

  useEffect(() => {
    let active = true
    setPdf(null)
    setPageCount(0)
    setFailed(false)
    const loadPdf = data
      ? Promise.resolve(data)
      : url
        ? fetch(url).then((response) => {
            if (!response.ok) throw new Error('Could not load PDF')
            return response.blob()
          })
        : api
            .get<Blob>(`/files/${fileId}/content`, { responseType: 'blob' })
            .then((response) => response.data)
    void loadPdf
      .then((pdf) => {
        if (active) setPdf(pdf)
      })
      .catch(() => {
        if (active) {
          setFailed(true)
          onErrorRef.current?.()
        }
      })
    return () => {
      active = false
    }
  }, [data, fileId, url])

  return (
    <div
      ref={viewportRef}
      data-testid="pdf-preview"
      role="region"
      aria-label="PDF document preview"
      aria-describedby={instructionsId}
      tabIndex={0}
      aria-keyshortcuts="ArrowLeft ArrowRight PageUp PageDown Home End Plus - 0"
      className="h-full w-full overflow-y-auto outline-offset-[-2px] focus-visible:outline-2 focus-visible:outline-blue-400 [overflow-anchor:none] [scrollbar-gutter:stable]"
    >
      <p id={instructionsId} className="sr-only">
        Use Up and Down to scroll, Left and Right or Page Up and Page Down to change pages, Home and
        End for the first and last pages, plus and minus to zoom, and zero to reset zoom. Press
        Escape to close the preview.
      </p>
      <div className="h-full min-h-full min-w-fit">
        {failed ? (
          <PdfMessage>Could not load this PDF.</PdfMessage>
        ) : pdf ? (
          <Document
            className="h-full [&>.react-pdf__message]:h-full"
            file={pdf}
            loading={<PdfPreviewLoading />}
            error={<PdfMessage>Could not render this PDF.</PdfMessage>}
            externalLinkTarget="_blank"
            externalLinkRel="noopener noreferrer"
            onLoadSuccess={handleLoadSuccess}
            onLoadError={handleError}
            onSourceError={handleError}
            onItemClick={({ pageNumber }) => onVisiblePageChange?.(pageNumber)}
          >
            {pageCount > 0 && (
              <PdfPageStack
                key={fileId}
                count={pageCount}
                page={page}
                scale={scale}
                viewportRef={viewportRef}
                onVisiblePageChange={onVisiblePageChange}
                onReady={handleReady}
                onError={handleError}
              />
            )}
          </Document>
        ) : (
          <PdfPreviewLoading />
        )}
      </div>
    </div>
  )
}

function PdfMessage({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="status"
      className="flex h-full min-h-64 items-center justify-center px-6 text-center text-sm text-white/70"
    >
      {children}
    </div>
  )
}
