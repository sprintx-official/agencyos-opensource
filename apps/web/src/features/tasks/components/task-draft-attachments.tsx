import { FileIcon } from '@/shared/components/file-icon'
import { formatFileSize } from '../types'
import type { MessageToTaskAttachment } from '@/features/message-to-task/message-to-task-store'

interface TaskDraftAttachmentsProps {
  attachments: MessageToTaskAttachment[]
  onRemove: (attachmentId: string) => void
}

export function TaskDraftAttachments({ attachments, onRemove }: TaskDraftAttachmentsProps) {
  if (attachments.length === 0) return null

  return (
    <div className="mt-7">
      <span className="mb-2 block text-[11px] font-medium uppercase tracking-wider text-muted">
        Attachments
      </span>
      <div className="space-y-1">
        {attachments.map((attachment) => (
          <div
            key={attachment.id}
            className="group flex items-center gap-2.5 rounded-lg border border-border px-3 py-2"
          >
            <FileIcon
              fileName={attachment.fileName}
              mimeType={attachment.mimeType}
              className="size-6 shrink-0"
            />
            <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-ink">
              {attachment.fileName}
            </span>
            <span className="text-[11px] text-muted">{formatFileSize(attachment.fileSize)}</span>
            <button
              type="button"
              aria-label={`Remove ${attachment.fileName}`}
              onClick={() => onRemove(attachment.id)}
              className="rounded p-1 text-muted transition-colors hover:bg-warm hover:text-ink"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
