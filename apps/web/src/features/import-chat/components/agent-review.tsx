import { Check, Undo2 } from 'lucide-react'
import { useRef, useState } from 'react'
import type { AgentRedaction, AgentReviewInput } from '@agencyos/types'
import { agentRedactionsSchema } from '@agencyos/validation'
import { Mask, useHideFinance } from '@/shared/components/money'

export function AgentReview({
  content,
  value,
  onChange,
  showPreview = true,
}: {
  content: string
  showPreview?: boolean
  value?: AgentReviewInput
  onChange: (review: AgentReviewInput) => void
}) {
  const textRef = useRef<HTMLParagraphElement>(null)
  const hideFinance = useHideFinance()
  const [editing, setEditing] = useState(false)
  const compact = !showPreview
  const [selected, setSelected] = useState<AgentRedaction | null>(null)
  const review = value ?? { redactions: [], approved: false, detectionStatus: 'failed' }
  const characters = Array.from(content)
  const redactions = review.redactions
  const segments: Array<{ text: string; hidden: boolean }> = []
  let offset = 0
  for (const range of redactions) {
    segments.push({ text: characters.slice(offset, range.start).join(''), hidden: false })
    segments.push({ text: characters.slice(range.start, range.end).join(''), hidden: true })
    offset = range.end
  }
  segments.push({ text: characters.slice(offset).join(''), hidden: false })

  function captureSelection() {
    if (hideFinance) return setSelected(null)
    const selection = window.getSelection()
    const element = textRef.current
    if (!selection?.rangeCount || selection.isCollapsed || !element) return setSelected(null)
    const range = selection.getRangeAt(0)
    if (!element.contains(range.startContainer) || !element.contains(range.endContainer)) {
      return setSelected(null)
    }
    const prefix = range.cloneRange()
    prefix.selectNodeContents(element)
    prefix.setEnd(range.startContainer, range.startOffset)
    const start = Array.from(prefix.toString()).length
    setSelected({ start, end: start + Array.from(range.toString()).length })
  }

  function updateRanges(ranges: AgentRedaction[]) {
    onChange({ ...review, approved: false, redactions: agentRedactionsSchema.parse(ranges) })
    setSelected(null)
  }

  return (
    <fieldset disabled={hideFinance || !content} className="space-y-1 min-w-0">
      {!content && (
        <p className="text-xs text-muted">
          No message text to approve. Imported files remain blocked from agents.
        </p>
      )}
      {hideFinance && (
        <p className="text-xs text-amber-700">
          Show financial details before reviewing this message.
        </p>
      )}
      <p
        ref={textRef}
        onMouseUp={captureSelection}
        onKeyUp={captureSelection}
        className="text-sm text-ink/80 leading-relaxed whitespace-pre-wrap break-words"
      >
        {segments.map((segment, index) =>
          segment.hidden ? (
            <mark key={index} className="bg-amber-100 text-amber-950 rounded-sm">
              <Mask>{segment.text}</Mask>
            </mark>
          ) : (
            <span key={index}>
              <Mask>{segment.text}</Mask>
            </span>
          ),
        )}
      </p>
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className={
              review.approved ? 'font-medium text-green-700' : 'font-medium text-amber-700'
            }
          >
            {compact
              ? review.approved
                ? 'Approved'
                : 'Pending approval'
              : review.approved
                ? 'Agent access approved'
                : 'Blocked from agents until reviewed'}
          </span>
          <span className="text-muted">
            {redactions.length} hidden passage{redactions.length === 1 ? '' : 's'}
          </span>
          {compact && (
            <>
              {review.detectionStatus !== 'complete' && (
                <span
                  className="text-amber-700"
                  title="AI suggestions are incomplete. Review the full message before approving."
                >
                  Manual review
                </span>
              )}
              <button
                type="button"
                onClick={() => setEditing(!editing)}
                className="text-muted hover:text-ink hover:underline"
                aria-expanded={editing}
              >
                {editing ? 'Done editing' : 'Edit hidden text'}
              </button>
              <button
                type="button"
                aria-label={review.approved ? 'Revoke approval' : 'Approve for agents'}
                title={review.approved ? 'Revoke approval' : 'Approve for agents'}
                onClick={() => onChange({ ...review, approved: !review.approved })}
                className="ml-auto p-1 rounded text-muted hover:bg-warm hover:text-ink"
              >
                {review.approved ? (
                  <Undo2 className="size-3.5" aria-hidden="true" />
                ) : (
                  <Check className="size-3.5" aria-hidden="true" />
                )}
              </button>
            </>
          )}
        </div>
        {!compact && !review.approved && (
          <p className="text-xs text-muted">
            {review.detectionStatus === 'complete'
              ? 'Check the AI highlights and select any missed pricing or commercial terms.'
              : 'AI suggestions are unavailable or incomplete. Review the full message manually.'}{' '}
            Quotes, offer details and attachments are not included in agent access.
          </p>
        )}
        {(!compact || editing || selected) && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!selected}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => selected && updateRanges([...redactions, selected])}
              className="text-xs rounded border border-border px-2 py-1 disabled:opacity-40"
            >
              Hide selected text
            </button>
            {redactions.map((range, index) => (
              <button
                type="button"
                key={`${range.start}-${range.end}`}
                onClick={() => updateRanges(redactions.filter((_, position) => position !== index))}
                className="text-xs rounded border border-border px-2 py-1"
                aria-label={`Remove redaction ${index + 1}`}
              >
                Redaction {index + 1} ×
              </button>
            ))}
            <button
              type="button"
              onClick={() => updateRanges([{ start: 0, end: characters.length }])}
              disabled={!characters.length}
              className="text-xs rounded border border-border px-2 py-1 disabled:opacity-40"
            >
              Hide entire message
            </button>
          </div>
        )}
        {showPreview && (
          <details>
            <summary className="cursor-pointer text-xs text-muted">Agent preview</summary>
            <p className="text-xs whitespace-pre-wrap break-words mt-2">
              {segments.map((segment, index) => (
                <span key={index}>
                  {segment.hidden ? '[Commercial details removed.]' : <Mask>{segment.text}</Mask>}
                </span>
              ))}
            </p>
          </details>
        )}
        {!compact && (
          <button
            type="button"
            onClick={() => onChange({ ...review, approved: !review.approved })}
            className="text-xs font-medium text-accent hover:underline"
          >
            {review.approved
              ? 'Revoke approval'
              : showPreview
                ? 'I reviewed this message — approve agent preview'
                : 'Approve for agents'}
          </button>
        )}
      </div>
    </fieldset>
  )
}
