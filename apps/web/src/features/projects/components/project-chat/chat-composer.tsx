import { useState, useRef, useCallback, useEffect } from 'react'
import { toast } from 'sonner'
import type { ChatUser } from '@/shared/lib/chat-store'
import { useAuthStore } from '@/shared/lib/auth'
import { useAudioRecorder } from '@/shared/hooks/use-audio-recorder'
import { ComposerPicker, type PickerItem } from './composer-picker'
import { ComposerPickerModal } from './composer-picker-modal'
import { RecordingBar, PendingFiles } from './composer-toolbar'
import { ComposerActionButtons } from './composer-action-buttons'
import { FilePreviewModal } from './file-preview-modal'
import { ChatEditor, type ChatEditorHandle } from './editor/chat-editor'
import { FormattingToolbar } from './editor/formatting-toolbar'
import type { MentionMatch } from './editor/use-suggestion'
import { useComposerDraft } from './use-composer-draft'
import { useEditLastMessage } from './use-edit-last-message'
import { ThreadMainChatOption, useThreadMainChatOption } from './thread-main-chat-option'
import type { MentionPayload } from './editor/serialize'
import { isPreviewableComposerFile, readyFileAttachments } from './composer-pending-files'
import { prepareVoiceNote } from './voice-recording'
import { useComposerUploads } from './use-composer-uploads'
import { QuoteComposerBar } from './quote-composer-bar'
import { useQuoteFocus } from './use-quote-focus'
import { composerScopeKey, useQuoteStore } from './chat-quote'

interface ChatComposerProps {
  scopeId: string
  projectId?: string
  conversationId?: string
  parentMessageId?: string
  members: Array<{ user: ChatUser; isOnline?: boolean }>
  onSend: (data: {
    content: string
    parentMessageId?: string
    alsoSendToMain?: boolean
    quotedMessageId?: string
    mentions?: MentionPayload
    references?: Array<{ type: 'file' | 'doc' | 'blocker' | 'task'; id: string }>
    fileAttachments?: ReturnType<typeof readyFileAttachments>
  }) => Promise<{ ok: boolean; error?: string }>
  onTyping: () => void
  placeholder?: string
  droppedFiles?: File[]
  onDroppedFilesConsumed?: () => void
  isDm?: boolean
  autoFocus?: boolean
}
export function ChatComposer({
  scopeId,
  projectId,
  conversationId,
  parentMessageId,
  members,
  onSend,
  onTyping,
  placeholder,
  droppedFiles,
  onDroppedFilesConsumed,
  isDm,
  autoFocus,
}: ChatComposerProps) {
  const uploadUrl = projectId
    ? `/projects/${projectId}/chat/upload`
    : conversationId
      ? `/${isDm ? 'dms' : 'channels'}/${conversationId}/upload`
      : null
  const composerScope = composerScopeKey(scopeId, parentMessageId)
  const { pendingFiles, uploading, uploadFiles, removePendingFile, clearPendingFiles } =
    useComposerUploads(uploadUrl, composerScope)
  const [picker, setPicker] = useState<MentionMatch | null>(null)
  const [modal, setModal] = useState<{ tab: 'files' | 'docs' } | null>(null)
  const [pendingPreviewFileId, setPendingPreviewFileId] = useState<string | null>(null)
  const [isEmpty, setIsEmpty] = useState(true)
  const [formatBar, setFormatBar] = useState<HTMLDivElement | null>(null)
  const { alsoSendToMain, setAlsoSendToMain, resetAlsoSendToMain, handleAuxiliarySend } =
    useThreadMainChatOption(parentMessageId, onSend)
  const { isRecording, duration, startRecording, stopRecording, cancelRecording } =
    useAudioRecorder()
  const [sending, setSending] = useState(false)
  const editorRef = useRef<ChatEditorHandle>(null)
  const quoted = useQuoteStore((s) => s.quoting[composerScope]) ?? null
  const setQuoting = useQuoteStore((s) => s.setQuoting)
  useQuoteFocus(composerScope, quoted, editorRef)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const lastTypingRef = useRef(0)
  const pickerRangeRef = useRef<{ from: number; to: number } | null>(null)

  const { save: saveDraft, clear: clearDraft } = useComposerDraft({
    scopeId,
    parentMessageId,
    editorRef,
    onLoaded: () => {
      setIsEmpty(editorRef.current?.isEmpty() ?? true)
      if (autoFocus) editorRef.current?.focus()
    },
  })

  const userId = useAuthStore((s) => s.user?.id)
  const handleArrowUpEmpty = useEditLastMessage(userId)

  const handleEditorTyping = useCallback(() => {
    const empty = editorRef.current?.isEmpty() ?? true
    setIsEmpty(empty)
    saveDraft()
    if (empty) return
    const now = Date.now()
    if (now - lastTypingRef.current > 2000) {
      lastTypingRef.current = now
      onTyping()
    }
  }, [onTyping, saveDraft])

  const handlePickerChange = useCallback((m: MentionMatch | null) => {
    pickerRangeRef.current = m ? { from: m.from, to: m.to } : null
    setPicker(m)
  }, [])

  const handleSubmit = useCallback(async () => {
    if (sending || uploading) return
    const editor = editorRef.current
    const serialized = editor?.getSerialized() ?? {
      content: '',
      mentions: { userIds: [], everyone: false, here: false },
      references: [],
    }
    const trimmed = serialized.content.trim()
    const fileAttachments = readyFileAttachments(pendingFiles)
    if (!trimmed && fileAttachments.length === 0) return

    const { mentions } = serialized
    const hasMentions = mentions.userIds.length > 0 || mentions.everyone || mentions.here

    setSending(true)
    try {
      await onSend({
        content: trimmed,
        parentMessageId,
        alsoSendToMain: parentMessageId && alsoSendToMain ? true : undefined,
        quotedMessageId: quoted?.id,
        mentions: hasMentions ? mentions : undefined,
        references: serialized.references.length > 0 ? serialized.references : undefined,
        fileAttachments: fileAttachments.length > 0 ? fileAttachments : undefined,
      })

      editor?.clear()
      setIsEmpty(true)
      clearPendingFiles()
      setPicker(null)
      pickerRangeRef.current = null
      clearDraft()
      resetAlsoSendToMain()
      setQuoting(composerScope, null)
    } finally {
      setSending(false)
    }
  }, [
    sending,
    uploading,
    pendingFiles,
    onSend,
    parentMessageId,
    alsoSendToMain,
    clearDraft,
    clearPendingFiles,
    resetAlsoSendToMain,
    quoted,
    composerScope,
    setQuoting,
  ])

  const handleSelectItem = useCallback((item: PickerItem) => {
    const range = pickerRangeRef.current ?? undefined
    editorRef.current?.insertReference(item, range)
    setPicker(null)
    pickerRangeRef.current = null
  }, [])

  const handleSelectFromModal = useCallback((item: PickerItem) => {
    editorRef.current?.insertReference(item)
    setModal(null)
  }, [])

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files?.length) return
    await uploadFiles(Array.from(files))
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  useEffect(() => {
    if (droppedFiles && droppedFiles.length > 0) {
      void uploadFiles(droppedFiles)
      onDroppedFilesConsumed?.()
    }
  }, [droppedFiles, onDroppedFilesConsumed, uploadFiles])

  const handlePaste = useCallback(
    (event: ClipboardEvent): boolean => {
      const items = event.clipboardData?.items
      if (!items) return false

      const imageFiles: File[] = []
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile()
          if (file) imageFiles.push(file)
        }
      }

      if (imageFiles.length > 0) {
        event.preventDefault()
        void uploadFiles(imageFiles)
        return true
      }
      return false
    },
    [uploadFiles],
  )

  const handleStartRecording = async () => {
    const ok = await startRecording()
    if (!ok) {
      toast.error('Could not access microphone')
    }
  }

  const handleStopRecording = async () => {
    const blob = await stopRecording()
    if (!blob) return
    const { file, ...voice } = await prepareVoiceNote(blob)
    await uploadFiles([file], voice)
  }

  const canSend = (!isEmpty || pendingFiles.length > 0) && !uploading && !sending
  const pendingPreviewFiles = pendingFiles.flatMap((file) =>
    isPreviewableComposerFile(file) && file.previewUrl
      ? [
          {
            ...file,
            url: file.previewUrl,
            canCopyImage: !file.uploading,
            isLocal: !!file.localPreviewUrl,
          },
        ]
      : [],
  )
  const pendingPreviewIndex = pendingPreviewFileId
    ? pendingPreviewFiles.findIndex((file) => file.fileId === pendingPreviewFileId)
    : -1

  if (isRecording) {
    return (
      <RecordingBar duration={duration} onCancel={cancelRecording} onStop={handleStopRecording} />
    )
  }

  return (
    <div className="px-4 pb-4 pt-2 relative" data-manage="conversations">
      {picker && (
        <ComposerPicker
          projectId={projectId}
          members={members}
          isDm={isDm}
          tab={picker.tab}
          query={picker.query}
          onTabChange={(tab) => setPicker((p) => (p ? { ...p, tab } : null))}
          onSelect={handleSelectItem}
          onClose={() => {
            setPicker(null)
            pickerRangeRef.current = null
          }}
        />
      )}

      <div className="border border-border rounded-lg transition-colors focus-within:border-ink/30 focus-within:shadow-sm bg-white">
        {quoted && (
          <QuoteComposerBar
            quoted={quoted}
            currentUserId={userId}
            onCancel={() => setQuoting(composerScope, null)}
          />
        )}
        <PendingFiles
          files={pendingFiles}
          onRemove={(fileId) => {
            if (fileId === pendingPreviewFileId) setPendingPreviewFileId(null)
            removePendingFile(fileId)
          }}
          onPreview={setPendingPreviewFileId}
        />
        <div ref={setFormatBar} />
        <ChatEditor
          ref={editorRef}
          placeholder={placeholder || 'Message this channel...'}
          onSubmit={handleSubmit}
          onPicker={handlePickerChange}
          onTyping={handleEditorTyping}
          onPaste={handlePaste}
          onArrowUpEmpty={handleArrowUpEmpty}
        />

        {parentMessageId && (
          <ThreadMainChatOption checked={alsoSendToMain} onChange={setAlsoSendToMain} />
        )}

        <div className="flex items-center justify-between px-2 pb-2 pt-0.5">
          <div className="flex items-center gap-0.5">
            <FormattingToolbar editorRef={editorRef} disabled={sending} barContainer={formatBar} />
            <span className="mx-1 h-4 w-px bg-border" aria-hidden />
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={handleFileSelect}
            />
            <ComposerActionButtons
              editorRef={editorRef}
              uploading={uploading}
              parentMessageId={parentMessageId}
              onUploadFromComputer={() => fileInputRef.current?.click()}
              onPickFromFiles={() => setModal({ tab: 'files' })}
              onAttachDoc={() => setModal({ tab: 'docs' })}
              onAuxiliarySend={handleAuxiliarySend}
              onStartRecording={handleStartRecording}
            />
          </div>

          <button
            onClick={handleSubmit}
            disabled={!canSend}
            className={`p-1.5 rounded-md transition-all ${canSend ? 'bg-ink text-white hover:bg-ink/90' : 'text-muted/30 cursor-not-allowed'}`}
            title="Send message"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24">
              <path
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5"
              />
            </svg>
          </button>
        </div>
      </div>
      {pendingPreviewIndex >= 0 && (
        <FilePreviewModal
          files={pendingPreviewFiles}
          initialIndex={pendingPreviewIndex}
          onClose={() => setPendingPreviewFileId(null)}
        />
      )}

      {modal && (
        <ComposerPickerModal
          open={true}
          onClose={() => setModal(null)}
          projectId={projectId}
          members={members}
          initialTab={modal.tab}
          onSelect={handleSelectFromModal}
        />
      )}
    </div>
  )
}
