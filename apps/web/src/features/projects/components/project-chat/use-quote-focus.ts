import { useEffect, useRef, type RefObject } from 'react'
import type { QuotedMessage } from '@/shared/lib/chat-store-types'
import type { ChatEditorHandle } from './editor/chat-editor'

export function useQuoteFocus(
  scope: string,
  quoted: QuotedMessage | null,
  editorRef: RefObject<ChatEditorHandle | null>,
): void {
  const last = useRef({ scope, id: quoted?.id ?? null })

  useEffect(() => {
    const id = quoted?.id ?? null
    const prev = last.current
    last.current = { scope, id }
    if (id && id !== prev.id && prev.scope === scope) editorRef.current?.focus()
  }, [quoted, scope, editorRef])
}
