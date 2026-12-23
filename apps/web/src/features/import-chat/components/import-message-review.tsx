import { useState } from 'react'
import { useHideFinance } from '@/shared/components/money'
import type { ImportAction, ImportState } from '../types'
import { MessageRow } from './message-row'

export function ImportMessageReview({
  state,
  dispatch,
  participants,
  firstNewIdx,
}: {
  state: ImportState
  dispatch: React.Dispatch<ImportAction>
  participants: string[]
  firstNewIdx: number
}) {
  const hidden = useHideFinance()
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const eligible = state.messages.flatMap((message, index) =>
    !message._duplicate &&
    !message.systemCardType &&
    message.content.trim() &&
    message.messageType !== 'SYSTEM' &&
    !message.agentReview?.approved
      ? [index]
      : [],
  )
  const selectedIndices = eligible.filter((index) => selected.has(index))
  const allSelected = eligible.length > 0 && selectedIndices.length === eligible.length
  const approved = state.messages.filter((m) => !m._duplicate && m.agentReview?.approved).length
  const unscanned = selectedIndices.some(
    (index) => state.messages[index].agentReview?.detectionStatus !== 'complete',
  )

  function approveSelected() {
    if (hidden) return
    for (const index of selectedIndices) {
      const review = state.messages[index].agentReview ?? {
        redactions: [],
        detectionStatus: 'failed' as const,
        approved: false,
      }
      dispatch({ type: 'SET_AGENT_REVIEW', index, review: { ...review, approved: true } })
    }
    setSelected(new Set())
  }

  return (
    <section aria-label="Messages for import" className="bg-white border border-border rounded-xl">
      <div className="sticky top-0 z-10 rounded-t-xl bg-white px-5 py-3 border-b border-border space-y-2">
        <div className="flex items-center gap-3 flex-wrap">
          <label className="flex items-center gap-2 text-xs text-ink">
            <input
              type="checkbox"
              aria-label="Select all new text messages"
              disabled={hidden || !eligible.length}
              checked={allSelected}
              onChange={() => setSelected(allSelected ? new Set() : new Set(eligible))}
            />
            Select all pending
          </label>
          <span className="text-xs text-muted">
            {approved} approved · {eligible.length} pending
          </span>
          <button
            type="button"
            disabled={hidden || !selectedIndices.length}
            onClick={approveSelected}
            className="ml-auto rounded-lg bg-ink text-surface px-3 py-2 text-xs font-medium disabled:opacity-40"
          >
            Approve selected ({selectedIndices.length})
          </button>
        </div>
        <p className="text-xs text-muted">
          Highlighted passages stay hidden from agents. Approve after reviewing the messages below.
          Files and offers stay excluded.
        </p>
        {unscanned && (
          <p className="text-xs text-amber-700">
            Some selected messages have no complete AI scan. Check their full text before approving.
          </p>
        )}
        {hidden && (
          <p className="text-xs text-amber-700">
            Show financial details before reviewing messages.
          </p>
        )}
      </div>
      <div className="divide-y divide-border">
        {state.messages.map((msg, idx) => (
          <div key={idx} className="flex items-start">
            {eligible.includes(idx) ? (
              <input
                type="checkbox"
                aria-label={`Select message ${idx + 1}`}
                disabled={hidden}
                className="ml-4 mt-5 shrink-0"
                checked={selected.has(idx)}
                onChange={() =>
                  setSelected((previous) => {
                    const next = new Set(previous)
                    if (next.has(idx)) next.delete(idx)
                    else next.add(idx)
                    return next
                  })
                }
              />
            ) : (
              <span className="ml-4 w-3 shrink-0" />
            )}
            <div className="min-w-0 flex-1">
              <MessageRow
                msg={msg}
                idx={idx}
                messages={state.messages}
                participants={participants}
                senderOverrides={state.senderOverrides}
                attachmentFiles={state.attachmentFiles}
                dispatch={dispatch}
                firstNewIdx={firstNewIdx}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
