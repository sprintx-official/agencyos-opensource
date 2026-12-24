import { useState } from 'react'
import { useAuthStore } from '@/shared/lib/auth'
import { ShareDialog } from '@/shared/components/share-dialog'
import { ExtractionStatusPill } from '@/features/file-intelligence/components/extraction-status-pill'
import { useFileExtractionViewer } from '@/features/file-intelligence/hooks/use-file-extraction-viewer'
import { FileIcon } from './file-icon'
import { useFileShareDialog } from '../hooks/use-file-share-dialog'
import { formatFileSize, formatDate } from '../types'
import type { FileRecord } from '../types'
import type { ExtractionStatusUi } from '@/features/file-intelligence/types'

interface FileGridViewProps {
  files: FileRecord[]
  onPreview: (file: FileRecord) => void
}

function GridCard({
  file,
  canShare,
  onOpenViewer,
  onContextMenu,
}: {
  file: FileRecord
  canShare: boolean
  onOpenViewer: (f: FileRecord) => void
  onContextMenu: (e: React.MouseEvent, file: FileRecord) => void
}) {
  const [shareOpen, setShareOpen] = useState(false)
  const share = useFileShareDialog(file, shareOpen)

  const childFailedCount = file.childFailedCount

  return (
    <div
      onClick={() => onOpenViewer(file)}
      onContextMenu={(e) => onContextMenu(e, file)}
      className="relative bg-surface border border-border rounded-xl overflow-hidden cursor-pointer hover:shadow-md transition-shadow group"
    >
      {canShare && (
        <div
          className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            data-manage="files"
            onClick={() => setShareOpen((o) => !o)}
            aria-label="Share"
            title="Share"
            className="p-1.5 rounded-lg bg-white/90 backdrop-blur text-muted hover:text-ink border border-border shadow-sm"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="18" cy="5" r="3" />
              <circle cx="6" cy="12" r="3" />
              <circle cx="18" cy="19" r="3" />
              <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
              <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
            </svg>
          </button>
          <ShareDialog
            open={shareOpen}
            onClose={() => setShareOpen(false)}
            title={`Share "${file.fileName}"`}
            {...share}
          />
        </div>
      )}
      <div className="h-32 flex items-center justify-center bg-warm overflow-hidden">
        <FileIcon
          fileType={file.fileType}
          fileName={file.fileName}
          mimeType={file.mimeType}
          className="w-12 h-12"
        />
      </div>
      <div className="p-3">
        <p className="text-sm font-medium text-ink truncate" title={file.fileName}>
          {file.fileName}
        </p>
        {(file.childCount ?? 0) > 0 && (
          <p className="text-xs text-muted mt-0.5">
            {file.childCount} {file.childCount === 1 ? 'entry' : 'entries'}
            {childFailedCount ? ` · ${childFailedCount} failed` : ''}
          </p>
        )}
        <div className="flex items-center justify-between mt-1.5">
          <span className="text-xs text-muted">{formatFileSize(file.fileSize)}</span>
          <span className="text-xs text-muted">{formatDate(file.createdAt)}</span>
        </div>
        <div className="mt-2 flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <ExtractionStatusPill
            status={(file.extractionStatus ?? 'NOT_QUEUED') as ExtractionStatusUi}
            errorCode={file.errorCode}
            errorMessage={file.errorMessage}
            attachmentId={file.id}
          />
        </div>
      </div>
    </div>
  )
}

export function FileGridView({ files, onPreview: _onPreview }: FileGridViewProps) {
  const currentUserId = useAuthStore((s) => s.user?.id)
  const currentUserRole = useAuthStore((s) => s.user?.role)
  const isClient = currentUserRole === 'CLIENT'

  const { openMenu, openViewer, contextMenu, viewerPanel } = useFileExtractionViewer(files)

  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 p-4">
        {files.map((file) => {
          const canShare =
            !isClient && (currentUserRole === 'OWNER' || file.uploadedById === currentUserId)
          return (
            <GridCard
              key={file.id}
              file={file}
              canShare={canShare}
              onOpenViewer={openViewer}
              onContextMenu={openMenu}
            />
          )
        })}
      </div>

      {contextMenu}
      {viewerPanel}
    </>
  )
}
