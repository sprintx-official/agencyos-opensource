import { useState } from 'react'
import { cn } from '@/shared/lib/utils'
import { UserAvatar } from '@/shared/components/user-avatar'
import { ShareDialog } from '@/shared/components/share-dialog'
import { useAuthStore } from '@/shared/lib/auth'
import { ExtractionStatusPill } from '@/features/file-intelligence/components/extraction-status-pill'
import { useFileExtractionViewer } from '@/features/file-intelligence/hooks/use-file-extraction-viewer'
import { FileIcon } from './file-icon'
import { useFileShareDialog } from '../hooks/use-file-share-dialog'
import { formatFileSize, formatDate, getFileTypeLabel, getFileTypeColor } from '../types'
import type { FileRecord } from '../types'
import type { ExtractionStatusUi } from '@/features/file-intelligence/types'

interface FileListViewProps {
  files: FileRecord[]
  onPreview: (file: FileRecord) => void
  onDownload: (id: string) => void
  onDelete: (file: FileRecord) => void
  hideClient?: boolean
}

function FileRow({
  file,
  hideClient,
  canShare,
  onOpenViewer,
  onDownload,
  onDelete,
  gridCols,
  minWidth,
  onContextMenu,
}: {
  file: FileRecord
  hideClient: boolean
  canShare: boolean
  onOpenViewer: (f: FileRecord) => void
  onDownload: (id: string) => void
  onDelete: (f: FileRecord) => void
  gridCols: string
  minWidth: string
  onContextMenu: (e: React.MouseEvent, file: FileRecord) => void
}) {
  const [shareOpen, setShareOpen] = useState(false)
  const share = useFileShareDialog(file, shareOpen)

  const showFailedCount = (file.childCount ?? 0) > 0 && file.childFailedCount

  return (
    <div
      className={cn(
        'grid gap-4 px-5 py-3.5 border-b border-border items-center hover:bg-warm transition-colors cursor-pointer',
        gridCols,
        minWidth,
      )}
      onClick={() => onOpenViewer(file)}
      onContextMenu={(e) => onContextMenu(e, file)}
    >
      <div className="flex items-center gap-3 min-w-0">
        <FileIcon
          fileType={file.fileType}
          fileName={file.fileName}
          mimeType={file.mimeType}
          className="w-7 h-7 flex-shrink-0"
        />
        <div className="min-w-0">
          <span className="text-sm font-medium text-ink truncate block">{file.fileName}</span>
          {(file.childCount ?? 0) > 0 && (
            <span className="text-xs text-muted">
              {file.childCount} {file.childCount === 1 ? 'entry' : 'entries'}
              {showFailedCount ? ` · ${file.childFailedCount} failed` : ''}
            </span>
          )}
        </div>
      </div>

      <div>
        <span
          className={cn(
            'text-[11px] px-2 py-0.5 rounded-full font-medium',
            getFileTypeColor(file.fileType),
          )}
        >
          {getFileTypeLabel(file.fileType)}
        </span>
      </div>

      {!hideClient && <p className="text-sm text-muted truncate">{file.account?.name || '—'}</p>}
      <p className="text-sm text-muted truncate">{file.project?.name || '—'}</p>

      <div className="flex items-center gap-2 min-w-0">
        {file.uploadedBy ? (
          <>
            <UserAvatar
              name={`${file.uploadedBy.firstName} ${file.uploadedBy.lastName}`}
              src={file.uploadedBy.avatarUrl}
              userId={file.uploadedBy.id}
              size="sm"
            />
            <span className="text-sm text-ink truncate">
              {file.uploadedBy.firstName} {file.uploadedBy.lastName}
            </span>
          </>
        ) : (
          <span className="text-sm text-muted">{'—'}</span>
        )}
      </div>

      <p className="text-xs text-muted">{formatDate(file.createdAt)}</p>
      <p className="text-xs text-muted">{formatFileSize(file.fileSize)}</p>

      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
        <ExtractionStatusPill
          status={(file.extractionStatus ?? 'NOT_QUEUED') as ExtractionStatusUi}
          errorCode={file.errorCode}
          errorMessage={file.errorMessage}
          attachmentId={file.id}
        />
      </div>

      <div className="flex items-center gap-1 relative" onClick={(e) => e.stopPropagation()}>
        {canShare && (
          <>
            <button
              data-manage="files"
              onClick={() => setShareOpen((o) => !o)}
              className="p-1.5 text-muted hover:text-ink hover:bg-warm rounded-lg transition-colors"
              title="Share"
              aria-label="Share"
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
          </>
        )}
        <button
          onClick={() => onDownload(file.id)}
          className="p-1.5 text-muted hover:text-ink hover:bg-warm rounded-lg transition-colors"
          title="Download"
          aria-label="Download"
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
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
        </button>
        <button
          data-manage="files"
          onClick={() => onDelete(file)}
          className="p-1.5 text-muted hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
          title="Delete"
          aria-label="Delete"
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
            <polyline points="3 6 5 6 21 6" />
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
          </svg>
        </button>
      </div>
    </div>
  )
}

export function FileListView({
  files,
  onPreview: _onPreview,
  onDownload,
  onDelete,
  hideClient = false,
}: FileListViewProps) {
  const currentUserId = useAuthStore((s) => s.user?.id)
  const currentUserRole = useAuthStore((s) => s.user?.role)
  const isClient = currentUserRole === 'CLIENT'

  const { openMenu, openViewer, contextMenu, viewerPanel } = useFileExtractionViewer(files)

  const gridCols = hideClient
    ? 'grid-cols-[2fr_0.8fr_1fr_1.2fr_0.8fr_0.6fr_0.9fr_auto]'
    : 'grid-cols-[2fr_0.8fr_1fr_1fr_1.2fr_0.8fr_0.6fr_0.9fr_auto]'
  const minWidth = hideClient ? 'min-w-[900px]' : 'min-w-[1000px]'

  return (
    <>
      <div
        className={cn('grid gap-4 px-5 py-3 border-b border-border bg-surface', gridCols, minWidth)}
      >
        <p className="text-[11px] text-muted uppercase tracking-wider font-medium">File</p>
        <p className="text-[11px] text-muted uppercase tracking-wider font-medium">Type</p>
        {!hideClient && (
          <p className="text-[11px] text-muted uppercase tracking-wider font-medium">Client</p>
        )}
        <p className="text-[11px] text-muted uppercase tracking-wider font-medium">Project</p>
        <p className="text-[11px] text-muted uppercase tracking-wider font-medium">Uploaded by</p>
        <p className="text-[11px] text-muted uppercase tracking-wider font-medium">Date</p>
        <p className="text-[11px] text-muted uppercase tracking-wider font-medium">Size</p>
        <p className="text-[11px] text-muted uppercase tracking-wider font-medium">AI</p>
        <p className="text-[11px] text-muted uppercase tracking-wider font-medium">Actions</p>
      </div>

      {files.map((file) => {
        const canShare =
          !isClient && (currentUserRole === 'OWNER' || file.uploadedById === currentUserId)
        return (
          <FileRow
            key={file.id}
            file={file}
            hideClient={hideClient}
            canShare={canShare}
            onOpenViewer={openViewer}
            onDownload={onDownload}
            onDelete={onDelete}
            gridCols={gridCols}
            minWidth={minWidth}
            onContextMenu={openMenu}
          />
        )
      })}

      {contextMenu}
      {viewerPanel}
    </>
  )
}
