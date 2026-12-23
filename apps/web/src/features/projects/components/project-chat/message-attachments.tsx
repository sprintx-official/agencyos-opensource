import { useMemo, useState } from 'react'
import type { MessageReferenceHydrated } from '@agencyos/types'
import { FilePreviewModal } from './file-preview-modal'
import { FileAttachment } from './file-attachment'
import { ReferenceCard } from './reference-card'
import { MessageLinkPreview } from './message-link-preview'
import type { ChatMessageRenderAttachment } from './chat-message-render-model'

interface LinkPreviewData {
  url: string
  title: string
  description: string
  image?: string
  siteName?: string
}

interface MessageAttachmentsProps {
  messageId: string
  files: ChatMessageRenderAttachment[]
  references?: MessageReferenceHydrated[]
  linkPreview?: LinkPreviewData
}

export function MessageAttachments({
  messageId,
  files,
  references,
  linkPreview,
}: MessageAttachmentsProps) {
  const [previewFileId, setPreviewFileId] = useState<string | null>(null)
  const [resolvedPreviewUrls, setResolvedPreviewUrls] = useState<Record<string, string>>({})

  const previewableFiles = useMemo(
    () =>
      files
        .map((file) => {
          const url = file.previewUrl ?? resolvedPreviewUrls[file.fileId]
          return url
            ? {
                fileId: file.fileId,
                fileName: file.fileName,
                fileSize: file.fileSize,
                mimeType: file.mimeType,
                url,
              }
            : null
        })
        .filter((file): file is NonNullable<typeof file> => file !== null),
    [files, resolvedPreviewUrls],
  )

  const previewIndex = previewFileId
    ? previewableFiles.findIndex((file) => file.fileId === previewFileId)
    : -1

  return (
    <>
      {files.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-2">
          {files.map((file) => (
            <FileAttachment
              key={file.fileId}
              file={file}
              onClick={(previewUrl) => {
                setResolvedPreviewUrls((current) => ({ ...current, [file.fileId]: previewUrl }))
                setPreviewFileId(file.fileId)
              }}
            />
          ))}
        </div>
      )}
      {previewIndex >= 0 && (
        <FilePreviewModal
          files={previewableFiles}
          initialIndex={previewIndex}
          onClose={() => setPreviewFileId(null)}
        />
      )}

      {references && references.length > 0 && (
        <div className="space-y-1 mt-1">
          {references.map((ref, i) => (
            <ReferenceCard
              key={`${ref.type}-${ref.id}-${i}`}
              reference={ref}
              messageId={messageId}
            />
          ))}
        </div>
      )}

      {linkPreview && <MessageLinkPreview preview={linkPreview} />}
    </>
  )
}
