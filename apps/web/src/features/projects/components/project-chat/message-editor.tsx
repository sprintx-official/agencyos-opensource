import { useEffect, useRef, useState } from 'react'
import type { ChatUser } from '@/shared/lib/chat-store'
import type { MessageReferenceHydrated } from '@agencyos/types'
import { ChatEditor, type ChatEditorHandle } from './editor/chat-editor'
import { FormattingToolbar } from './editor/formatting-toolbar'
import { deserializeContent } from './editor/deserialize'
import { ComposerPicker, type PickerItem } from './composer-picker'
import type { MentionMatch } from './editor/use-suggestion'
import type { MentionPayload } from './editor/serialize'

interface MessageEditorProps {
  content: string
  mentions?: { userIds: string[]; everyone: boolean; here: boolean }
  references?: MessageReferenceHydrated[]
  members?: Array<{ user: ChatUser; isOnline?: boolean }>
  isDm?: boolean
  onSave: (content: string, mentions: MentionPayload) => void
  onCancel: () => void
}

function refContext(references?: MessageReferenceHydrated[]) {
  return (references ?? [])
    .filter((r): r is Extract<MessageReferenceHydrated, { allowed: true }> => r.allowed === true)
    .map((r) => ({
      type: r.type,
      id: r.id,
      title: 'title' in r ? r.title : undefined,
      fileName: 'fileName' in r ? (r.fileName as string) : undefined,
    }))
}

export function MessageEditor({
  content,
  mentions,
  references,
  members,
  isDm,
  onSave,
  onCancel,
}: MessageEditorProps) {
  const editorRef = useRef<ChatEditorHandle>(null)
  const pickerRangeRef = useRef<{ from: number; to: number } | null>(null)
  const [picker, setPicker] = useState<MentionMatch | null>(null)

  const seedRef = useRef({ content, members, references, mentions })

  useEffect(() => {
    const seed = seedRef.current
    const json = deserializeContent(seed.content, {
      members: seed.members,
      references: refContext(seed.references),
      mentions: seed.mentions,
    })
    editorRef.current?.setJSON(json)
    requestAnimationFrame(() => editorRef.current?.focus())
  }, [])

  const handleSave = () => {
    const serialized = editorRef.current?.getSerialized()
    const trimmed = serialized?.content.trim() ?? ''
    const nextMentions = serialized?.mentions
    if (trimmed && nextMentions && (trimmed !== content || !sameMentions(mentions, nextMentions))) {
      onSave(trimmed, nextMentions)
    } else {
      onCancel()
    }
  }

  const handlePicker = (match: MentionMatch | null) => {
    if (!match || match.tab !== 'people') {
      pickerRangeRef.current = null
      setPicker(null)
      return
    }
    pickerRangeRef.current = { from: match.from, to: match.to }
    setPicker(match)
  }

  const closePicker = () => {
    pickerRangeRef.current = null
    setPicker(null)
  }

  const selectPickerItem = (item: PickerItem) => {
    editorRef.current?.insertReference(item, pickerRangeRef.current ?? undefined)
    closePicker()
  }

  return (
    <div className="relative mt-0.5">
      {picker && (
        <ComposerPicker
          members={members ?? []}
          isDm={isDm}
          tab="people"
          tabs={['people']}
          query={picker.query}
          onTabChange={() => {}}
          onSelect={selectPickerItem}
          onClose={closePicker}
        />
      )}
      <div className="rounded-lg border border-blue-300 bg-white focus-within:ring-2 focus-within:ring-blue-200">
        <ChatEditor
          ref={editorRef}
          placeholder="Edit message…"
          onSubmit={handleSave}
          onPicker={handlePicker}
          onPaste={() => false}
          onEscape={onCancel}
        />
        <div className="flex items-center gap-0.5 border-t border-border/60 px-2 py-1">
          <FormattingToolbar editorRef={editorRef} />
        </div>
      </div>
      <div className="mt-1.5 flex items-center gap-2 text-[11px]">
        <button
          type="button"
          onClick={handleSave}
          className="rounded-md bg-ink px-2.5 py-1 font-medium text-white transition-colors hover:bg-ink/90"
        >
          Save
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="px-2.5 py-1 text-muted transition-colors hover:text-ink"
        >
          Cancel
        </button>
        <span className="ml-1 text-muted/60">Esc to cancel · Enter to save</span>
      </div>
    </div>
  )
}

function sameMentions(current: MentionPayload | undefined, next: MentionPayload): boolean {
  const currentIds = new Set(Array.isArray(current) ? current : (current?.userIds ?? []))
  const nextIds = new Set(next.userIds)
  const currentEveryone = Array.isArray(current) ? false : (current?.everyone ?? false)
  const currentHere = Array.isArray(current) ? false : (current?.here ?? false)
  return (
    currentIds.size === nextIds.size &&
    [...currentIds].every((id) => nextIds.has(id)) &&
    currentEveryone === next.everyone &&
    currentHere === next.here
  )
}
