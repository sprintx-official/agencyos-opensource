import { useEffect, useRef } from 'react'
import type { JSONContent } from '@tiptap/react'
import { chatDraftKey } from '@/shared/lib/chat-draft-key'
import type { ChatEditorHandle } from './editor/chat-editor'

const SAVE_DEBOUNCE_MS = 300

interface UseComposerDraftInput {
  scopeId: string
  parentMessageId?: string
  editorRef: React.RefObject<ChatEditorHandle | null>
  onLoaded: () => void
}

export function useComposerDraft({
  scopeId,
  parentMessageId,
  editorRef,
  onLoaded,
}: UseComposerDraftInput) {
  const key = chatDraftKey(scopeId, parentMessageId)
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hasLoadedRef = useRef(false)
  const onLoadedRef = useRef(onLoaded)
  onLoadedRef.current = onLoaded
  const hydratedKeyRef = useRef<string | null>(null)

  useEffect(() => {
    if (hydratedKeyRef.current === key) return
    hydratedKeyRef.current = key

    hasLoadedRef.current = false
    const raw = localStorage.getItem(key)
    if (!raw) {
      onLoadedRef.current()
      hasLoadedRef.current = true
    } else {
      try {
        const json = JSON.parse(raw) as JSONContent
        requestAnimationFrame(() => {
          editorRef.current?.setJSON(json)
          onLoadedRef.current()
          hasLoadedRef.current = true
        })
      } catch {
        localStorage.removeItem(key)
        onLoadedRef.current()
        hasLoadedRef.current = true
      }
    }
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    }
  }, [key, editorRef])

  const save = () => {
    if (!hasLoadedRef.current) return
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(() => {
      const editor = editorRef.current
      if (!editor) return
      if (editor.isEmpty()) {
        localStorage.removeItem(key)
        return
      }
      const json = editor.getJSON()
      try {
        localStorage.setItem(key, JSON.stringify(json))
      } catch {
        // Quota exceeded or private mode — silently drop.
      }
    }, SAVE_DEBOUNCE_MS)
  }

  const clear = () => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    localStorage.removeItem(key)
  }

  return { save, clear }
}
