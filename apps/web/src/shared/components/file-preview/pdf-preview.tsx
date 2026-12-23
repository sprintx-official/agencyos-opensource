import { lazy, Suspense, useState } from 'react'
import { PdfPreviewLoading } from './pdf-preview-loading'
import { PdfPreviewToolbar } from './pdf-preview-toolbar'
import { handlePdfPreviewKey } from './pdf-preview-keyboard'
import type { PreviewFile } from './file-preview-types'

const PdfPreviewSurface = lazy(() =>
  import('./pdf-preview-surface').then((module) => ({ default: module.PdfPreviewSurface })),
)

export interface PdfPreviewControls {
  page: number
  scale: number
  onPageCountChange: (count: number) => void
  onVisiblePageChange: (page: number) => void
}

interface PdfPreviewProps {
  file: PreviewFile
  controls?: PdfPreviewControls
  data?: Blob
  onReady?: () => void
  onError?: () => void
}

export function PdfPreview({ file, controls, data, onReady, onError }: PdfPreviewProps) {
  const [page, setPage] = useState(1)
  const [pageCount, setPageCount] = useState<number | null>(null)
  const [scale, setScale] = useState(1)

  return (
    <div
      className="flex h-full min-h-0 w-full flex-col bg-[#242424]"
      onKeyDown={(event) => {
        if (!controls) handlePdfPreviewKey(event.nativeEvent, pageCount, setPage, setScale)
      }}
    >
      {!controls && (
        <div className="flex shrink-0 justify-center border-b border-white/10 px-2 py-2">
          <PdfPreviewToolbar
            page={page}
            pageCount={pageCount}
            scale={scale}
            onPageChange={setPage}
            onScaleChange={setScale}
          />
        </div>
      )}
      <div className="min-h-0 flex-1">
        <Suspense fallback={<PdfPreviewLoading />}>
          <PdfPreviewSurface
            fileId={file.fileId}
            url={file.isLocal ? file.url : undefined}
            data={data}
            page={controls?.page ?? page}
            scale={controls?.scale ?? scale}
            onPageCountChange={controls?.onPageCountChange ?? setPageCount}
            onVisiblePageChange={controls?.onVisiblePageChange ?? setPage}
            onReady={onReady}
            onError={onError}
          />
        </Suspense>
      </div>
    </div>
  )
}
