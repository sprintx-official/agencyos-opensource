import { ExtractionStatusPill } from '@/features/file-intelligence/components/extraction-status-pill'
import { useFileExtractionViewer } from '@/features/file-intelligence/hooks/use-file-extraction-viewer'
import type { SearchHit } from '@/features/file-intelligence/api'
import type { FileRecord } from '../types'
import type { ExtractionStatusUi } from '@/features/file-intelligence/types'

interface Props {
  hits: SearchHit[]
}

export function ContentSearchResults({ hits }: Props) {
  const syntheticFiles: FileRecord[] = hits.map((h) => ({
    id: h.attachmentId,
    fileName: h.fileName,
    fileType: 'OTHER',
    mimeType: h.mimeType,
    fileSize: 0,
    storageUrl: '',
    createdAt: '',
    extractionStatus: h.extractionStatus,
  }))
  const { openViewer, viewerPanel } = useFileExtractionViewer(syntheticFiles)

  if (hits.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <p className="text-sm text-muted">No results found inside file content.</p>
      </div>
    )
  }

  return (
    <>
      <ul className="divide-y divide-border">
        {hits.map((hit) => {
          const synthetic = syntheticFiles.find((f) => f.id === hit.attachmentId)
          return (
            <li
              key={hit.attachmentId}
              className="px-5 py-3 hover:bg-warm cursor-pointer"
              onClick={() => synthetic && openViewer(synthetic)}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink truncate">{hit.fileName}</p>
                  <p className="text-xs text-muted mt-0.5">{hit.mimeType}</p>
                  {hit.snippet && (
                    <p className="text-xs text-muted mt-1 line-clamp-2">{hit.snippet}</p>
                  )}
                </div>
                <ExtractionStatusPill
                  status={(hit.extractionStatus ?? 'NOT_QUEUED') as ExtractionStatusUi}
                />
              </div>
            </li>
          )
        })}
      </ul>
      {viewerPanel}
    </>
  )
}
