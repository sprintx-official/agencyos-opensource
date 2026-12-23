import { useMemo, useState } from 'react'
import { UserAvatar } from '@/shared/components/user-avatar'
import { FilePreviewModal } from '@/shared/components/file-preview/file-preview-modal'
import type { ChatUser } from '@/shared/lib/chat-store'
import { MessageMarkdown } from '@/features/projects/components/project-chat/message-markdown'
import { MessageLinkPreview } from '@/features/projects/components/project-chat/message-link-preview'
import { FileAttachment } from '@/features/projects/components/project-chat/file-attachment'
import { useSignedFileUrls } from '@/features/projects/components/project-chat/use-signed-file-urls'

interface ForwardedSenderSnapshot {
  id?: string
  firstName?: string
  lastName?: string
  avatarUrl?: string | null
}

interface ForwardedFromShape {
  senderName?: string
  sourceLabel?: string
  sentAt?: string
  sender?: ForwardedSenderSnapshot | null
  mentionedUsers?: ChatUser[]
}

interface ForwardedMessageCardProps {
  content: string
  metadata: Record<string, unknown> | undefined
  forwardedFrom: ForwardedFromShape
  members?: Array<{ user: ChatUser; isOnline: boolean }>
}

const EMOJI_ONLY_RE = /^[\p{Emoji}\u{FE0F}\u{200D}\s]{1,11}$/u

export function ForwardedMessageCard({
  content,
  metadata,
  forwardedFrom,
  members,
}: ForwardedMessageCardProps) {
  const [previewIndex, setPreviewIndex] = useState<number | null>(null)

  const rawFiles = (metadata?.files || []) as Array<{
    fileId: string
    fileName: string
    fileSize: number
    mimeType: string
    previewUrl?: string
  }>
  const fetchedUrls = useSignedFileUrls(rawFiles)
  const files = rawFiles.map((f) => ({
    ...f,
    previewUrl: fetchedUrls[f.fileId] || f.previewUrl,
  }))
  const filteredFiles = files.filter((f) => f.previewUrl)

  const mentions = metadata?.mentions as
    | { userIds: string[]; everyone: boolean; here: boolean }
    | undefined
  const linkPreview = metadata?.linkPreview as
    | { url: string; title: string; description: string; image?: string; siteName?: string }
    | undefined

  const senderName =
    forwardedFrom.senderName ||
    (forwardedFrom.sender
      ? `${forwardedFrom.sender.firstName ?? ''} ${forwardedFrom.sender.lastName ?? ''}`.trim()
      : 'Unknown')

  const augmentedMembers = useMemo(() => {
    const base = members ?? []
    const extras = forwardedFrom.mentionedUsers ?? []
    if (extras.length === 0) return base
    const seen = new Set(base.map((m) => m.user.id))
    const merged = [...base]
    for (const user of extras) {
      if (!seen.has(user.id)) merged.push({ user, isOnline: false })
    }
    return merged
  }, [members, forwardedFrom.mentionedUsers])

  const trimmed = content.trim()
  const isOnlyEmoji = trimmed.length > 0 && trimmed.length <= 11 && EMOJI_ONLY_RE.test(trimmed)

  const sentAt = forwardedFrom.sentAt
  const formattedTime = sentAt
    ? new Date(sentAt).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : null

  return (
    <div className="mt-1">
      <div className="flex items-center gap-1 text-[10px] text-muted mb-1">
        <svg
          className="w-3 h-3"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M21 10h-10a8 8 0 00-8 8v2M21 10l-6 6m6-6l-6-6"
          />
        </svg>
        <span>
          Forwarded from <span className="font-medium text-ink/70">{senderName}</span>
          {forwardedFrom.sourceLabel && (
            <span className="text-muted/70"> · {forwardedFrom.sourceLabel}</span>
          )}
        </span>
      </div>

      <div className="border-l-2 border-border bg-surface/40 rounded-r-md pl-3 pr-3 py-2">
        <div className="flex items-center gap-2 mb-1">
          <UserAvatar
            name={senderName}
            src={forwardedFrom.sender?.avatarUrl}
            userId={forwardedFrom.sender?.id}
            size="sm"
            className="w-6 h-6"
          />
          <span className="text-[12px] font-semibold text-ink">{senderName}</span>
          {formattedTime && (
            <span className="text-[11px] text-muted tabular-nums">{formattedTime}</span>
          )}
        </div>

        {content &&
          (isOnlyEmoji ? (
            <div className="text-3xl leading-normal py-0.5">{content}</div>
          ) : (
            <MessageMarkdown content={content} mentions={mentions} members={augmentedMembers} />
          ))}

        {files.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-2">
            {files.map((file) => (
              <FileAttachment
                key={file.fileId}
                file={file}
                onClick={() => {
                  if (!file.previewUrl) return
                  setPreviewIndex(filteredFiles.findIndex((f) => f.fileId === file.fileId))
                }}
              />
            ))}
          </div>
        )}

        {previewIndex !== null && filteredFiles.length > 0 && (
          <FilePreviewModal
            files={filteredFiles.map((f) => ({
              fileId: f.fileId,
              fileName: f.fileName,
              mimeType: f.mimeType,
              url: f.previewUrl!,
            }))}
            initialIndex={previewIndex}
            onClose={() => setPreviewIndex(null)}
          />
        )}

        {linkPreview && <MessageLinkPreview preview={linkPreview} />}
      </div>
    </div>
  )
}
