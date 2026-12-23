import type { ComponentProps, RefObject } from 'react'
import { ComposerAttachMenu } from './composer-attach-menu'
import { EmojiPickerPopover } from './emoji-picker'
import { ComposerGifButton } from './composer-gif-button'
import { ComposerStickerButton } from './composer-sticker-button'
import { ComposerVoiceButton } from './composer-voice-button'
import type { ChatEditorHandle } from './editor/chat-editor'

interface Props {
  editorRef: RefObject<ChatEditorHandle | null>
  uploading: boolean
  parentMessageId?: string
  onUploadFromComputer: () => void
  onPickFromFiles: () => void
  onAttachDoc: () => void
  onAuxiliarySend: ComponentProps<typeof ComposerGifButton>['onSend']
  onStartRecording: () => void
}

export function ComposerActionButtons({
  editorRef,
  uploading,
  parentMessageId,
  onUploadFromComputer,
  onPickFromFiles,
  onAttachDoc,
  onAuxiliarySend,
  onStartRecording,
}: Props) {
  return (
    <>
      <ComposerAttachMenu
        trigger={
          <button
            className="p-1.5 text-muted hover:text-ink transition-colors rounded-md hover:bg-surface"
            title="Attach"
            disabled={uploading}
            type="button"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
              />
            </svg>
          </button>
        }
        onUploadFromComputer={onUploadFromComputer}
        onPickFromFiles={onPickFromFiles}
        onAttachDoc={onAttachDoc}
      />
      <button
        className="p-1.5 text-muted hover:text-ink transition-colors rounded-md hover:bg-surface"
        title="Mention someone"
        onClick={() => {
          editorRef.current?.insertAtCursor('@')
          editorRef.current?.focus()
        }}
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9"
          />
        </svg>
      </button>
      <EmojiPickerPopover
        align="start"
        onSelect={(emoji) => {
          editorRef.current?.insertAtCursor(emoji)
          editorRef.current?.focus()
        }}
        trigger={
          <button
            type="button"
            className="p-1.5 text-muted hover:text-ink transition-colors rounded-md hover:bg-surface"
            title="Insert emoji"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </button>
        }
      />
      <ComposerGifButton parentMessageId={parentMessageId} onSend={onAuxiliarySend} />
      <ComposerStickerButton parentMessageId={parentMessageId} onSend={onAuxiliarySend} />
      <ComposerVoiceButton onStart={onStartRecording} disabled={uploading} />
    </>
  )
}
