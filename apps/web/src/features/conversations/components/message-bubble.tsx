import { InlineAgentMessage } from '@/features/import-chat/components/inline-agent-message'
import { AgentApprovalAction } from '@/features/import-chat/components/agent-approval-action'
import { Upload } from 'lucide-react'
import { DateInput } from '@/shared/components/date-time-picker/date-input'
import { useState, useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { UserAvatar } from '@/shared/components/user-avatar'
import { FilePreviewModal } from '@/shared/components/file-preview/file-preview-modal'
import { type PreviewFile } from '@/shared/components/file-preview/file-preview-types'
import { fetchAttachmentDownloadUrl } from '../api'
import { getSenderName, messageTime, type MessageInfo } from '../types'
import { GigCard } from './message-attachments'
import { ConversationFileAttachments } from './conversation-file-attachments'

export function InlineTimeEditor({
  msg,
  onSave,
  onCancel,
}: {
  msg: MessageInfo
  onSave: (messageId: string, sentAt: string) => Promise<void>
  onCancel: () => void
}) {
  const toLocal = (iso: string) => {
    const d = new Date(iso)
    const off = d.getTimezoneOffset()
    const local = new Date(d.getTime() - off * 60000)
    return local.toISOString().slice(0, 16)
  }

  const [value, setValue] = useState(toLocal(msg.sentAt))
  const [saving, setSaving] = useState(false)

  async function handleSave() {
    setSaving(true)
    try {
      await onSave(msg.id, new Date(value).toISOString())
      onCancel()
    } finally {
      setSaving(false)
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleSave()
    }
    if (e.key === 'Escape') onCancel()
  }

  return (
    <div className="flex items-center gap-1.5 mt-1">
      <DateInput
        type="datetime-local"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        autoFocus
        className="text-[11px] border border-border rounded px-1.5 py-0.5 bg-white focus:outline-none focus:border-ink/40"
      />
      <button
        onClick={handleSave}
        disabled={saving}
        className="text-[10px] font-medium bg-ink text-surface px-2 py-0.5 rounded hover:bg-accent transition-colors disabled:opacity-50"
      >
        Save
      </button>
      <button onClick={onCancel} className="text-[10px] text-muted hover:text-ink">
        Esc
      </button>
    </div>
  )
}

interface MessageBubbleProps {
  msg: MessageInfo
  showAvatar: boolean
  showSenderName: boolean
  onUploadFile?: (messageId: string, file: File) => void
  onEditMessage?: (messageId: string, content: string) => Promise<void>
  salesChannelId?: string | null
  editingTimestamp?: boolean
  onSaveTimestamp?: (messageId: string, sentAt: string) => Promise<void>
  onCancelTimestamp?: () => void
  triggerEdit?: boolean
  onEditDone?: () => void
  canReviewAgentAccess?: boolean
}

export function MessageBubble({
  msg,
  showAvatar,
  showSenderName,
  onUploadFile,
  onEditMessage,
  salesChannelId,
  editingTimestamp,
  onSaveTimestamp,
  onCancelTimestamp,
  triggerEdit,
  onEditDone,
  canReviewAgentAccess = false,
}: MessageBubbleProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [editContent, setEditContent] = useState(msg.content)
  const [saving, setSaving] = useState(false)
  const [previewFile, setPreviewFile] = useState<PreviewFile | null>(null)

  const contentRef = useRef(msg.content)
  contentRef.current = msg.content

  useEffect(() => {
    if (!triggerEdit) return
    setEditContent(contentRef.current)
    setIsEditing(true)
  }, [triggerEdit])

  const isTeam = msg.senderType === 'TEAM_MEMBER'
  const senderName = getSenderName(msg)
  const meta = msg.metadata as Record<string, unknown> | undefined
  const replyQuote = meta?.replyQuote as { quotedSender: string; quotedText: string } | undefined
  const gig = meta?.gig as { title?: string; url?: string; imageUrl?: string } | undefined
  const attachmentRefs = (meta?.attachmentRefs || []) as string[]
  const uploadedCount = msg.attachments?.length || 0
  const missingRefs = attachmentRefs.slice(uploadedCount)

  const senderTypeBadge =
    msg.senderType === 'TEAM_MEMBER'
      ? { bg: 'bg-blue-50', text: 'text-blue-600', label: 'Team' }
      : { bg: 'bg-amber-50', text: 'text-amber-600', label: 'Client' }

  async function handleSaveEdit() {
    if (!onEditMessage || editContent.trim() === msg.content) {
      setIsEditing(false)
      onEditDone?.()
      return
    }
    setSaving(true)
    try {
      await onEditMessage(msg.id, editContent.trim())
      setIsEditing(false)
      onEditDone?.()
    } finally {
      setSaving(false)
    }
  }

  function handleEditKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSaveEdit()
    } else if (e.key === 'Escape') {
      setEditContent(msg.content)
      setIsEditing(false)
      onEditDone?.()
    }
  }

  async function handleDownloadAttachment(attachmentId: string) {
    try {
      window.location.href = await fetchAttachmentDownloadUrl(attachmentId)
    } catch {
      toast.error('Could not download file')
    }
  }

  return (
    <div className={`flex gap-2.5 ${isTeam ? 'flex-row-reverse' : 'flex-row'} relative`}>
      <div className="w-8 shrink-0 flex items-end">
        {showAvatar ? (
          <UserAvatar
            name={senderName}
            src={msg.sender?.avatarUrl}
            userId={isTeam ? (msg.senderId ?? undefined) : undefined}
            size="md"
          />
        ) : null}
      </div>

      <div
        className={`flex flex-col max-w-[80%] sm:max-w-[65%] ${isTeam ? 'items-end' : 'items-start'}`}
      >
        {showSenderName && (
          <div
            className={`flex items-center gap-1.5 mb-1 ${isTeam ? 'flex-row-reverse' : 'flex-row'}`}
          >
            <span className="text-xs font-medium text-ink">{senderName}</span>
            <span
              className={`text-[11px] px-1.5 py-0.5 rounded-full font-medium ${senderTypeBadge.bg} ${senderTypeBadge.text}`}
            >
              {senderTypeBadge.label}
            </span>
          </div>
        )}

        <div className="relative group/message">
          {canReviewAgentAccess && !isEditing && msg.content.trim() && (
            <div
              className={`absolute -top-3 ${isTeam ? 'left-1' : 'right-1'} z-10 opacity-100 sm:opacity-0 sm:group-hover/message:opacity-100 sm:group-focus-within/message:opacity-100 transition-opacity`}
            >
              <AgentApprovalAction key={msg.content} messageId={msg.id} content={msg.content} />
            </div>
          )}
          {isEditing ? (
            <div className="w-full">
              <textarea
                autoFocus
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                onKeyDown={handleEditKeyDown}
                className="w-full px-3 py-2 rounded-2xl text-sm leading-relaxed border border-blue-300 focus:ring-2 focus:ring-blue-200 outline-none resize-none bg-white min-w-[200px]"
                rows={Math.max(2, editContent.split('\n').length)}
              />
              <div className="flex items-center gap-2 mt-1">
                <button
                  onClick={handleSaveEdit}
                  disabled={saving}
                  className="text-[11px] font-medium bg-ink text-surface px-2.5 py-1 rounded-md hover:bg-accent transition-colors disabled:opacity-50"
                >
                  Save
                </button>
                <button
                  onClick={() => {
                    setEditContent(msg.content)
                    setIsEditing(false)
                  }}
                  className="text-[11px] text-muted hover:text-ink"
                >
                  Cancel
                </button>
                <span className="text-[10px] text-muted">Enter to save, Esc to cancel</span>
              </div>
            </div>
          ) : (
            <div
              className={`px-3 py-2 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap break-words overflow-hidden ${isTeam ? 'bg-blue-50 text-blue-900 rounded-tr-sm' : 'bg-white border border-border text-ink rounded-tl-sm'}`}
              style={{ overflowWrap: 'anywhere' }}
            >
              {replyQuote && (
                <div className="mb-1.5 pl-2 border-l-2 border-gray-300 rounded-sm">
                  <p className="text-[11px] font-medium text-muted">{replyQuote.quotedSender}</p>
                  <p className="text-xs text-muted line-clamp-2">{replyQuote.quotedText}</p>
                </div>
              )}
              {canReviewAgentAccess ? (
                <InlineAgentMessage messageId={msg.id} content={msg.content} />
              ) : (
                msg.content
              )}
              {msg.isEdited && <span className="text-[10px] text-muted ml-1.5">(edited)</span>}
            </div>
          )}
        </div>

        {gig && <GigCard gig={gig} salesChannelId={salesChannelId} />}

        {msg.attachments && (
          <ConversationFileAttachments
            attachments={msg.attachments}
            onPreview={setPreviewFile}
            onDownload={handleDownloadAttachment}
          />
        )}

        {previewFile && (
          <FilePreviewModal
            files={[previewFile]}
            initialIndex={0}
            onClose={() => setPreviewFile(null)}
          />
        )}

        {missingRefs.length > 0 && onUploadFile && (
          <div className="flex flex-wrap gap-1.5 mt-1">
            {missingRefs.map((ref, i) => {
              const m = ref.match(/^(.+?)\s+\((.+)\)$/)
              const name = m ? m[1] : ref
              const size = m ? m[2] : ''
              return (
                <label
                  key={i}
                  className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs cursor-pointer transition-colors bg-amber-50 border border-amber-200 text-amber-700 hover:bg-amber-100"
                >
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) onUploadFile(msg.id, file)
                      e.target.value = ''
                    }}
                  />
                  <Upload aria-hidden="true" className="size-3 shrink-0" strokeWidth={1.7} />
                  <span className="truncate max-w-[140px]">{name}</span>
                  {size && <span className="text-[10px] opacity-70">{size}</span>}
                </label>
              )
            })}
          </div>
        )}

        <span className="text-[10px] text-muted mt-1">{messageTime(msg.sentAt)}</span>
        {editingTimestamp && onSaveTimestamp && onCancelTimestamp && (
          <InlineTimeEditor msg={msg} onSave={onSaveTimestamp} onCancel={onCancelTimestamp} />
        )}
      </div>
    </div>
  )
}
