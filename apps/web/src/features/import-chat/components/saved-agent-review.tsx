import { useState } from 'react'
import { useIsMutating, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { AgentReviewInput } from '@agencyos/types'
import { useHideFinance } from '@/shared/components/money'
import { fetchAgentReview, saveAgentReview } from '../agent-review-api'
import { AgentReview } from './agent-review'

export function SavedAgentReview({
  messageId,
  onClose,
}: {
  messageId: string
  onClose: () => void
}) {
  const client = useQueryClient()
  const hidden = useHideFinance()
  const busy = useIsMutating({ mutationKey: ['import-agent-review-write', messageId] }) > 0
  const [edited, setEdited] = useState<{
    review: AgentReviewInput
    digest: string
    base: string
  } | null>(null)
  const [saving, setSaving] = useState(false)
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['import-agent-review', messageId],
    queryFn: () => fetchAgentReview(messageId),
    staleTime: 0,
  })

  const currentDraft =
    data && edited?.digest === data.contentDigest && edited?.base === JSON.stringify(data.review)
      ? edited
      : null

  async function save() {
    if (
      !data ||
      !currentDraft ||
      hidden ||
      client.isMutating({ mutationKey: ['import-agent-review-write', messageId] })
    )
      return
    setSaving(true)
    try {
      await client
        .getMutationCache()
        .build(client, {
          mutationKey: ['import-agent-review-write', messageId],
          mutationFn: () => saveAgentReview(messageId, currentDraft),
        })
        .execute(undefined)
      client.setQueryData(['import-agent-review', messageId], {
        ...data,
        review: currentDraft.review,
      })
      await client.invalidateQueries({ queryKey: ['bulk-agent-review'] })
      toast.success(currentDraft.review.approved ? 'Agent access approved' : 'Agent access blocked')
      onClose()
    } catch (err) {
      const error = err as {
        response?: { status?: number; data?: { error?: { message?: string } } }
      }
      toast.error(error.response?.data?.error?.message ?? 'Could not save review')
      if (error.response?.status === 409) {
        setEdited(null)
        void refetch()
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <aside
      aria-label="Review agent access"
      className="fixed inset-y-0 right-0 z-[60] w-full max-w-xl bg-white border-l border-border shadow-xl flex flex-col"
    >
      <div className="flex items-center justify-between p-4 border-b border-border">
        <h2 className="text-sm font-semibold">Review agent access</h2>
        <button type="button" onClick={onClose} className="text-xs text-muted">
          Close
        </button>
      </div>
      <div className="p-4 overflow-y-auto flex-1">
        {isPending && <p className="text-sm text-muted">Loading message…</p>}
        {isError && (
          <p role="alert" className="text-sm text-red-600">
            Could not load review. <button onClick={() => void refetch()}>Retry</button>
          </p>
        )}
        {data && (
          <AgentReview
            showPreview={false}
            content={data.content}
            value={currentDraft?.review ?? data.review}
            onChange={(review) =>
              setEdited({ review, digest: data.contentDigest, base: JSON.stringify(data.review) })
            }
          />
        )}
      </div>
      <div className="p-4 border-t border-border">
        <button
          type="button"
          disabled={!currentDraft || saving || busy || hidden}
          onClick={() => void save()}
          className="text-sm font-medium text-accent disabled:opacity-40"
        >
          {saving ? 'Saving…' : 'Save review'}
        </button>
      </div>
    </aside>
  )
}
