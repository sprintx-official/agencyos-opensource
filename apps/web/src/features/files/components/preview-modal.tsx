import { useState } from 'react'
import { useAuthStore } from '@/shared/lib/auth'
import { Modal } from '@/shared/components/modal'
import { ShareDialog } from '@/shared/components/share-dialog'
import { FilePreviewContent } from '@/shared/components/file-preview/file-preview-content'
import { FileIcon } from './file-icon'
import { useFilePreviewUrl } from '../hooks/use-files'
import { useFileShareDialog } from '../hooks/use-file-share-dialog'
import { formatFileSize, formatDate } from '../types'
import type { FileRecord } from '../types'

interface PreviewModalProps {
  file: FileRecord | null
  onClose: () => void
  onDownload: (id: string) => void
}

export function PreviewModal({ file, onClose, onDownload }: PreviewModalProps) {
  const [shareOpen, setShareOpen] = useState(false)
  const currentUserId = useAuthStore((s) => s.user?.id)
  const currentUserRole = useAuthStore((s) => s.user?.role)
  const canShare = currentUserRole === 'OWNER' || (!!file && file.uploadedById === currentUserId)
  const share = useFileShareDialog(file, shareOpen && !!file)

  const { data: previewUrl = null, isLoading: loadingUrl } = useFilePreviewUrl(file?.id)

  if (!file) return null

  return (
    <Modal
      open={true}
      onClose={onClose}
      ariaLabel={`File preview: ${file.fileName}`}
      trapFocus={!file.mimeType.startsWith('video/') && !file.mimeType.startsWith('audio/')}
    >
      <div className="relative bg-white rounded-2xl border border-border shadow-2xl w-full max-w-3xl mx-4 sm:mx-0 h-[90vh] flex flex-col modal-panel">
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-border">
          <div className="flex items-center gap-3 min-w-0">
            <FileIcon
              fileType={file.fileType}
              fileName={file.fileName}
              mimeType={file.mimeType}
              className="w-6 h-6 flex-shrink-0"
            />
            <h2 className="text-lg text-ink font-medium truncate">{file.fileName}</h2>
          </div>
          <div className="flex items-center gap-1 flex-shrink-0 relative">
            {canShare && (
              <>
                <button
                  data-manage="files"
                  onClick={() => setShareOpen((o) => !o)}
                  aria-label="Share"
                  title="Share"
                  className="text-muted hover:text-ink transition-colors p-1.5 hover:bg-warm rounded-lg"
                >
                  <svg
                    width="16"
                    height="16"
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
              onClick={onClose}
              aria-label="Close"
              className="text-muted hover:text-ink transition-colors p-1.5 hover:bg-warm rounded-lg"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        </div>

        <div className="h-[70vh] min-h-0 flex-1 overflow-hidden px-6 py-6 flex items-center justify-center">
          {loadingUrl ? (
            <div className="flex items-center gap-2 text-muted">
              <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                  fill="none"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                />
              </svg>
              <span className="text-sm">Loading preview...</span>
            </div>
          ) : !previewUrl ? (
            <div className="text-center py-12">
              <FileIcon
                fileType={file.fileType}
                fileName={file.fileName}
                mimeType={file.mimeType}
                className="w-16 h-16 mx-auto mb-4"
              />
              <p className="text-sm text-muted mb-4">Could not load preview.</p>
              <button
                onClick={() => onDownload(file.id)}
                className="px-4 py-2 text-sm bg-accent text-surface rounded-lg hover:bg-accent/90 transition-colors"
              >
                Download to view
              </button>
            </div>
          ) : (
            <FilePreviewContent
              file={{
                fileId: file.id,
                fileName: file.fileName,
                fileSize: file.fileSize,
                mimeType: file.mimeType,
                url: previewUrl,
              }}
              onDownload={() => onDownload(file.id)}
              layout="fullscreen"
            />
          )}
        </div>

        <div className="flex items-center justify-between px-6 py-4 border-t border-border bg-surface/80 backdrop-blur-sm rounded-b-2xl">
          <div className="flex items-center gap-4 text-xs text-muted">
            <span>{formatFileSize(file.fileSize)}</span>
            {file.uploadedBy && (
              <span>
                Uploaded by {file.uploadedBy.firstName} {file.uploadedBy.lastName}
              </span>
            )}
            <span>{formatDate(file.createdAt)}</span>
          </div>
          <button
            onClick={() => onDownload(file.id)}
            className="px-4 py-2 text-sm bg-accent text-surface rounded-lg hover:bg-accent/90 transition-colors"
          >
            Download
          </button>
        </div>
      </div>
    </Modal>
  )
}
