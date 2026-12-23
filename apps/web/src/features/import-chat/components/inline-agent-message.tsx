import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { BD_ROLES, type AgentRedaction } from '@agencyos/types'
import { useAuthStore } from '@/shared/lib/auth'
import { Mask, useHideFinance } from '@/shared/components/money'
import { useAgentRedactions } from '../hooks/use-agent-redactions'

type TextAction = { range: AgentRedaction; restore: boolean; left: number; top: number }

export function InlineAgentMessage({ messageId, content }: { messageId: string; content: string }) {
  const role = useAuthStore((state) => state.user?.role)
  const hidden = useHideFinance()
  if (hidden || !role || !['OWNER', ...BD_ROLES].includes(role)) return <Mask>{content}</Mask>
  return <EditableMessage key={`${messageId}:${content}`} messageId={messageId} content={content} />
}

function EditableMessage({ messageId, content }: { messageId: string; content: string }) {
  const textRef = useRef<HTMLSpanElement>(null)
  const actionRef = useRef<HTMLDivElement>(null)
  const [action, setAction] = useState<TextAction | null>(null)
  const review = useAgentRedactions(messageId, content)
  const characters = Array.from(content)
  const segments: Array<{ text: string; range?: AgentRedaction }> = []
  let offset = 0
  for (const range of review.redactions) {
    segments.push({ text: characters.slice(offset, range.start).join('') })
    segments.push({ text: characters.slice(range.start, range.end).join(''), range })
    offset = range.end
  }
  segments.push({ text: characters.slice(offset).join('') })

  useEffect(() => {
    if (!action) return
    function dismiss(event: Event) {
      if (review.busy) return
      if (event instanceof KeyboardEvent && event.key !== 'Escape') return
      if (
        event.type === 'pointerdown' &&
        (actionRef.current?.contains(event.target as Node) ||
          textRef.current?.contains(event.target as Node))
      )
        return
      setAction(null)
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', dismiss)
    window.addEventListener('scroll', dismiss, true)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', dismiss)
      window.removeEventListener('scroll', dismiss, true)
    }
  }, [action, review.busy])

  function showAction(range: AgentRedaction, restore: boolean, rectangle: DOMRect) {
    setAction({
      range,
      restore,
      left: Math.max(8, Math.min(rectangle.left, window.innerWidth - 190)),
      top: Math.max(8, Math.min(rectangle.bottom + 6, window.innerHeight - 44)),
    })
  }

  function captureSelection() {
    if (!review.ready || review.busy) return setAction(null)
    const selection = window.getSelection()
    const element = textRef.current
    if (!selection?.rangeCount || selection.isCollapsed || !element) return setAction(null)
    const range = selection.getRangeAt(0)
    if (!element.contains(range.startContainer) || !element.contains(range.endContainer))
      return setAction(null)
    const prefix = range.cloneRange()
    prefix.selectNodeContents(element)
    prefix.setEnd(range.startContainer, range.startOffset)
    const start = Array.from(prefix.toString()).length
    const selected = { start, end: start + Array.from(range.toString()).length }
    showAction(selected, false, range.getBoundingClientRect?.() ?? element.getBoundingClientRect())
  }

  return (
    <>
      <span
        ref={textRef}
        data-agent-message-text
        onMouseUp={captureSelection}
        onKeyUp={(event) => {
          if (!['Enter', ' ', 'Escape'].includes(event.key)) captureSelection()
        }}
      >
        {segments.map((segment, index) =>
          segment.range ? (
            <mark
              key={`${segment.range.start}-${segment.range.end}`}
              role="button"
              tabIndex={review.busy ? -1 : 0}
              aria-label="Edit text hidden from agents"
              aria-disabled={review.busy}
              title="Hidden from agents. Click to restore."
              className="bg-amber-100 text-amber-950 rounded-sm cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-600"
              onClick={(event) => {
                if (review.busy || !window.getSelection()?.isCollapsed) return
                showAction(segment.range!, true, event.currentTarget.getBoundingClientRect())
              }}
              onKeyDown={(event) => {
                if (review.busy || !['Enter', ' '].includes(event.key)) return
                event.preventDefault()
                event.stopPropagation()
                showAction(segment.range!, true, event.currentTarget.getBoundingClientRect())
              }}
            >
              <Mask>{segment.text}</Mask>
            </mark>
          ) : (
            <span key={`text-${index}`}>
              <Mask>{segment.text}</Mask>
            </span>
          ),
        )}
      </span>
      {review.error && (
        <span className="block text-[10px] text-amber-700">
          Could not load hidden text. Reload to edit.
        </span>
      )}
      {action &&
        review.ready &&
        createPortal(
          <div
            ref={actionRef}
            role="toolbar"
            aria-label="Agent text visibility"
            style={{ left: action.left, top: action.top }}
            className="fixed z-[70] rounded-lg border border-border bg-white shadow-md px-1 py-0.5 whitespace-normal"
          >
            <button
              type="button"
              disabled={review.busy}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() =>
                void review.change(action.range, action.restore).then((saved) => {
                  if (saved) {
                    setAction(null)
                    window.getSelection()?.removeAllRanges()
                  }
                })
              }
              className="rounded px-2 py-1 text-xs text-ink hover:bg-warm disabled:opacity-50"
            >
              {review.busy ? 'Saving…' : action.restore ? 'Restore text' : 'Hide from agents'}
            </button>
          </div>,
          document.body,
        )}
    </>
  )
}
