import type { BulkAgentReviewResult } from '@agencyos/types'
import { useHideFinance } from '@/shared/components/money'
import { useBulkAgentReview } from '../hooks/use-bulk-agent-review'
import { AgentReview } from './agent-review'

export function BulkAgentReview({
  conversationId,
  userId,
  onClose,
}: {
  conversationId: string
  userId: string
  onClose: () => void
}) {
  const flow = useBulkAgentReview(conversationId, userId)
  const hidden = useHideFinance()
  const status = flow.status.data
  const result = status?.status === 'COMPLETED' ? (status.result as BulkAgentReviewResult) : null
  const button = 'rounded border border-border px-3 py-1.5 text-xs disabled:opacity-40'
  return (
    <aside
      aria-label="Bulk AI agent review"
      className="fixed inset-y-0 right-0 z-[60] w-full max-w-2xl bg-white border-l border-border shadow-xl flex flex-col"
    >
      <header className="p-4 border-b border-border flex items-center justify-between">
        <h2 className="text-sm font-semibold">Review chat for agent access</h2>
        <button type="button" className={button} onClick={onClose}>
          Close
        </button>
      </header>
      <div className="p-4 border-b border-border space-y-3">
        <p className="text-xs text-muted">
          AI highlights pricing and commercial passages to hide. Review messages, select them, and
          approve together. Original messages stay unchanged. Attachments and offers stay excluded.
        </p>
        <button
          type="button"
          className={button}
          onClick={() => void flow.start()}
          disabled={flow.starting || flow.running || hidden}
        >
          {flow.starting ? 'Queuing…' : flow.running ? 'Scanning…' : 'Scan with AI'}
        </button>
        {flow.running && (
          <p role="status" className="text-xs text-muted">
            Scanning in the background. You can close this panel and return later. Suggestions
            appear as batches finish.
          </p>
        )}
        {result && (
          <p role="status" className="text-xs text-muted">
            Scan finished: {result.suggested} suggested, {result.failed} need manual review,{' '}
            {result.skipped} unchanged or skipped. No messages were automatically approved.
          </p>
        )}
        {status?.status === 'FAILED' && (
          <p role="alert" className="text-xs text-red-700">
            {status.errorMessage}
          </p>
        )}
        {flow.status.isError && (
          <p role="alert" className="text-xs text-red-700">
            Could not load scan status. Saved suggestions remain available.
          </p>
        )}
        {hidden && (
          <p className="text-xs text-amber-700">
            Show financial details before reviewing this chat.
          </p>
        )}
      </div>
      <div className="p-4 overflow-y-auto flex-1 space-y-4">
        {flow.page.isPending && <p className="text-sm text-muted">Loading messages…</p>}
        {flow.page.isError && (
          <p role="alert" className="text-sm text-red-700">
            Could not load reviews.{' '}
            <button type="button" onClick={() => void flow.page.refetch()}>
              Retry
            </button>
          </p>
        )}
        {flow.page.data?.messages.length === 0 && (
          <p className="text-sm text-muted">No message text to review.</p>
        )}
        <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 bg-white py-2">
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              aria-label="Select all messages on this page"
              checked={flow.pending.length > 0 && flow.selected.length === flow.pending.length}
              disabled={hidden || flow.saving || !flow.pending.length}
              onChange={flow.toggleAll}
            />
            Select pending on this page
          </label>
          <button
            type="button"
            className={`${button} ml-auto bg-ink text-surface`}
            disabled={hidden || flow.saving || !flow.selected.length}
            onClick={() => void flow.approveSelected()}
          >
            Approve selected ({flow.selected.length})
          </button>
        </div>
        {flow.selected.some(
          (message) => flow.reviewFor(message).detectionStatus !== 'complete',
        ) && (
          <p className="text-xs text-amber-700">
            Some selected messages have no complete AI scan. Check their full text before approving.
          </p>
        )}
        {flow.messages.map((message) => (
          <fieldset
            key={`${message.id}:${message.contentDigest}`}
            disabled={flow.saving}
            className="rounded-lg border border-border p-3 space-y-3"
          >
            <div className="flex items-center gap-2 text-xs text-muted">
              {!flow.reviewFor(message).approved && (
                <input
                  type="checkbox"
                  aria-label={`Select message from ${message.senderName} at ${message.sentAt}`}
                  disabled={hidden}
                  checked={flow.selected.some((selected) => selected.id === message.id)}
                  onChange={() => flow.toggle(message)}
                />
              )}
              <span className="font-medium text-ink">{message.senderName}</span>
              <time>{new Date(message.sentAt).toLocaleString()}</time>
            </div>
            <AgentReview
              content={message.content}
              value={flow.reviewFor(message)}
              showPreview={false}
              onChange={(review) => {
                if (
                  review.approved !== flow.reviewFor(message).approved &&
                  review.redactions === flow.reviewFor(message).redactions
                ) {
                  void flow.saveOne(message, review)
                } else flow.edit(message, review)
              }}
            />
          </fieldset>
        ))}
      </div>
      <footer className="p-4 border-t border-border space-y-3">
        {flow.dirty && (
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-amber-700">Redaction changes are not saved yet.</span>
            <button
              type="button"
              className={button}
              disabled={hidden || flow.saving}
              onClick={() => void flow.saveEdits()}
            >
              Save changes
            </button>
          </div>
        )}
        <div className="flex items-center gap-2">
          <button
            type="button"
            className={button}
            disabled={!flow.hasPreviousPage || flow.saving || flow.dirty}
            onClick={flow.previousPage}
          >
            Previous page
          </button>
          <span className="text-xs text-muted">Page {flow.pageNumber}</span>
          <button
            type="button"
            className={button}
            disabled={!flow.page.data?.nextCursor || flow.saving || flow.dirty}
            onClick={flow.nextPage}
          >
            Next page
          </button>
        </div>
      </footer>
    </aside>
  )
}
