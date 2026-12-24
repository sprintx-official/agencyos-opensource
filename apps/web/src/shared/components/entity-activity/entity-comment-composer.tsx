import { useCallback, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Paperclip, Send } from 'lucide-react'
import { toast } from 'sonner'
import { useAuthStore } from '@/shared/lib/auth'
import {
  ComposerPicker,
  type PickerItem,
  type PickerTab,
} from '@/features/projects/components/project-chat/composer-picker'
import { PendingFiles } from '@/features/projects/components/project-chat/composer-toolbar'
import {
  ChatEditor,
  type ChatEditorHandle,
} from '@/features/projects/components/project-chat/editor/chat-editor'
import { FormattingToolbar } from '@/features/projects/components/project-chat/editor/formatting-toolbar'
import type { MentionMatch } from '@/features/projects/components/project-chat/editor/use-suggestion'
import { readyFileAttachments } from '@/features/projects/components/project-chat/composer-pending-files'
import { fetchMentionables, postComment } from './entity-activity-api'
import { useEntityCommentUploads } from './use-entity-comment-uploads'

interface EntityCommentComposerProps {
  entityId: string
  basePath: string
  commentsCacheKey: string
  timelineCacheKey: string
  projectId?: string | null
  accountId?: string | null
  disabled?: boolean
  allowInternal?: boolean
}

const PICKER_TABS: PickerTab[] = ['people', 'tasks', 'docs']

export function EntityCommentComposer({
  entityId,
  basePath,
  commentsCacheKey,
  timelineCacheKey,
  projectId,
  accountId,
  disabled = false,
  allowInternal = false,
}: EntityCommentComposerProps) {
  const editorRef = useRef<ChatEditorHandle>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const pickerRangeRef = useRef<{ from: number; to: number } | null>(null)
  const [picker, setPicker] = useState<MentionMatch | null>(null)
  const [isEmpty, setIsEmpty] = useState(true)
  const [internal, setInternal] = useState(false)
  const queryClient = useQueryClient()
  const user = useAuthStore((state) => state.user)
  const { pendingFiles, uploading, uploadFiles, removePendingFile, clearPendingFiles } =
    useEntityCommentUploads({ basePath, projectId, accountId })
  const mentionables = useQuery({
    queryKey: [`${commentsCacheKey}-mentionables`, entityId],
    queryFn: () => fetchMentionables(basePath),
    enabled: Boolean(user),
    staleTime: 30_000,
  })
  const members = (mentionables.data ?? []).map((member) => ({ user: member, isOnline: false }))

  const mutation = useMutation({
    mutationFn: async () => {
      const serialized = editorRef.current?.getSerialized()
      const attachments = readyFileAttachments(pendingFiles)
      return postComment(basePath, {
        content: serialized?.content.trim() ?? '',
        mentions: serialized?.mentions,
        references: serialized?.references.filter(
          (reference) => reference.type === 'task' || reference.type === 'doc',
        ),
        attachmentIds: attachments.map((attachment) => attachment.fileId),
        isInternal: allowInternal && internal ? true : undefined,
      })
    },
    onSuccess: async () => {
      editorRef.current?.clear()
      setIsEmpty(true)
      setPicker(null)
      pickerRangeRef.current = null
      setInternal(false)
      clearPendingFiles()
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: [commentsCacheKey, entityId] }),
        queryClient.invalidateQueries({ queryKey: [timelineCacheKey, entityId] }),
      ])
    },
    onError: () => toast.error('Failed to post comment'),
  })

  const submit = useCallback(() => {
    if (disabled || uploading || mutation.isPending) return
    if ((editorRef.current?.isEmpty() ?? true) && pendingFiles.length === 0) return
    mutation.mutate()
  }, [disabled, mutation, pendingFiles.length, uploading])

  const handlePicker = useCallback((match: MentionMatch | null) => {
    if (match && !PICKER_TABS.includes(match.tab)) {
      setPicker(null)
      pickerRangeRef.current = null
      return
    }
    pickerRangeRef.current = match ? { from: match.from, to: match.to } : null
    setPicker(match)
  }, [])

  const selectItem = useCallback((item: PickerItem) => {
    editorRef.current?.insertReference(item, pickerRangeRef.current ?? undefined)
    setPicker(null)
    pickerRangeRef.current = null
  }, [])

  const handlePaste = useCallback(
    (event: ClipboardEvent) => {
      const files = Array.from(event.clipboardData?.items ?? []).flatMap((item) => {
        if (!item.type.startsWith('image/')) return []
        const file = item.getAsFile()
        return file ? [file] : []
      })
      if (!files.length) return false
      event.preventDefault()
      void uploadFiles(files)
      return true
    },
    [uploadFiles],
  )

  if (!user) return null
  const canSend = (!isEmpty || pendingFiles.length > 0) && !uploading && !mutation.isPending
  return (
    <div className="relative mt-4 border-t border-border pt-4" data-manage="">
      {picker && (
        <ComposerPicker
          projectId={projectId ?? undefined}
          members={members}
          isDm
          tabs={PICKER_TABS}
          tab={picker.tab}
          query={picker.query}
          onTabChange={(tab) => setPicker((current) => (current ? { ...current, tab } : null))}
          onSelect={selectItem}
          onClose={() => setPicker(null)}
        />
      )}
      <div
        className={`min-w-0 flex-1 rounded-xl border transition focus-within:border-accent/40 focus-within:ring-2 focus-within:ring-accent/10 ${
          allowInternal && internal ? 'border-amber-300 bg-amber-50/40' : 'border-border bg-panel'
        }`}
      >
        <PendingFiles files={pendingFiles} onRemove={removePendingFile} />
        <ChatEditor
          ref={editorRef}
          disabled={disabled}
          placeholder="Add a comment…"
          onSubmit={submit}
          onPicker={handlePicker}
          onTyping={() => setIsEmpty(editorRef.current?.isEmpty() ?? true)}
          onPaste={handlePaste}
        />
        <div className="flex items-center justify-between gap-2 px-2 pb-2 pt-1">
          <div className="flex min-w-0 items-center gap-0.5">
            <FormattingToolbar editorRef={editorRef} disabled={disabled || mutation.isPending} />
            <button
              data-manage=""
              type="button"
              title="Upload attachment"
              disabled={disabled || uploading}
              onClick={() => fileInputRef.current?.click()}
              className="cursor-pointer rounded-md p-1.5 text-muted transition-colors hover:bg-surface hover:text-ink disabled:cursor-default disabled:opacity-40"
            >
              <Paperclip className="size-4" />
            </button>
            <button
              type="button"
              title="Mention person"
              onClick={() => {
                pickerRangeRef.current = null
                editorRef.current?.focus()
                setPicker({ tab: 'people', query: '', from: 0, to: 0 })
              }}
              className="cursor-pointer rounded-md p-1.5 text-sm text-muted transition-colors hover:bg-surface hover:text-ink"
            >
              @
            </button>
            {allowInternal && (
              <button
                type="button"
                title="Internal note — the client will not see this"
                aria-pressed={internal}
                onClick={() => setInternal((value) => !value)}
                className={`cursor-pointer rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                  internal
                    ? 'bg-amber-100 text-amber-800'
                    : 'text-muted hover:bg-surface hover:text-ink'
                }`}
              >
                Internal
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(event) => {
                const files = Array.from(event.target.files ?? [])
                if (files.length) void uploadFiles(files)
                event.target.value = ''
              }}
            />
          </div>
          <button
            type="button"
            aria-label="Post comment"
            disabled={!canSend || disabled}
            onClick={submit}
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-ink text-white transition hover:bg-black disabled:cursor-not-allowed disabled:bg-border"
          >
            <Send className="size-3.5" />
          </button>
        </div>
      </div>
    </div>
  )
}
