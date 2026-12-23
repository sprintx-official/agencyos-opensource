import { AttachmentCard } from '@/shared/components/attachment-card'
import { InlineVideoPlayer } from '@/shared/components/inline-video-player'
import { FileIcon } from '@/shared/components/file-icon'
import {
  DOCX_MIME_TYPE,
  type PreviewFile,
} from '@/shared/components/file-preview/file-preview-types'
import type { MessageInfo } from '../types'
import { AttachmentPreview } from './message-attachments'

export function ConversationFileAttachments({
  attachments,
  onPreview,
  onDownload,
}: {
  attachments: NonNullable<MessageInfo['attachments']>
  onPreview: (file: PreviewFile) => void
  onDownload: (fileId: string) => void
}) {
  return (
    <>
      {attachments.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-1">
          {attachments.map((att) => {
            const isImage = att.fileType === 'IMAGE'
            const isVideo =
              att.fileType === 'VIDEO' || /\.(mp4|webm|mov|m4v|ogv)$/i.test(att.fileName)
            const isDocx = att.fileName.toLowerCase().endsWith('.docx')
            const isPdf = att.fileName.toLowerCase().endsWith('.pdf')
            const sizeLabel =
              att.fileSize < 1048576
                ? `${(att.fileSize / 1024).toFixed(0)} KB`
                : `${(att.fileSize / 1048576).toFixed(1)} MB`
            return (
              <AttachmentPreview key={att.id} attachment={att}>
                {(state) => {
                  const presignedUrl = state.status === 'ready' ? state.url : null
                  return isVideo ? (
                    <InlineVideoPlayer
                      src={presignedUrl ?? undefined}
                      title={att.fileName}
                      unavailable={state.status === 'unavailable'}
                      onDownload={() => onDownload(att.id)}
                      onPreview={
                        presignedUrl
                          ? () =>
                              onPreview({
                                fileId: att.id,
                                fileName: att.fileName,
                                fileSize: att.fileSize,
                                mimeType: 'video/mp4',
                                url: presignedUrl,
                              })
                          : undefined
                      }
                    />
                  ) : isImage ? (
                    <a
                      href={presignedUrl || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block"
                    >
                      {state.status === 'ready' ? (
                        <img
                          src={state.url}
                          alt={att.fileName}
                          className="max-w-[200px] w-full max-h-[150px] rounded-lg border border-border object-cover"
                        />
                      ) : (
                        <div className="w-[200px] h-[100px] rounded-lg border border-border bg-surface flex items-center justify-center">
                          <span className="text-xs text-muted">
                            {state.status === 'loading' ? 'Loading...' : 'File unavailable'}
                          </span>
                        </div>
                      )}
                      <span className="text-[10px] text-muted">{att.fileName}</span>
                    </a>
                  ) : (
                    <AttachmentCard
                      title={att.fileName}
                      onDownload={() => onDownload(att.id)}
                      onOpen={
                        presignedUrl
                          ? () => window.open(presignedUrl, '_blank', 'noopener,noreferrer')
                          : undefined
                      }
                      onPreview={
                        presignedUrl && (isDocx || isPdf)
                          ? () =>
                              onPreview({
                                fileId: att.id,
                                fileName: att.fileName,
                                fileSize: att.fileSize,
                                mimeType: isPdf ? 'application/pdf' : DOCX_MIME_TYPE,
                                url: presignedUrl,
                              })
                          : undefined
                      }
                    >
                      <a
                        href={presignedUrl || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(event) => {
                          if (!presignedUrl) {
                            event.preventDefault()
                            return
                          }
                          if (!isDocx && !isPdf) return
                          event.preventDefault()
                          event.stopPropagation()
                          onPreview({
                            fileId: att.id,
                            fileName: att.fileName,
                            fileSize: att.fileSize,
                            mimeType: isPdf ? 'application/pdf' : DOCX_MIME_TYPE,
                            url: presignedUrl,
                          })
                        }}
                        className="flex items-center gap-2 flex-1 min-w-0 rounded-l-xl px-2.5 py-2.5 focus-visible:outline-2 focus-visible:outline-teal-500"
                      >
                        <FileIcon
                          fileName={att.fileName}
                          fileType={att.fileType}
                          className="size-6 shrink-0"
                        />
                        <span className="text-xs text-ink truncate max-w-[140px]">
                          {att.fileName}
                        </span>
                        <span className="text-[10px] text-muted shrink-0">{sizeLabel}</span>
                      </a>
                    </AttachmentCard>
                  )
                }}
              </AttachmentPreview>
            )
          })}
        </div>
      )}
    </>
  )
}
