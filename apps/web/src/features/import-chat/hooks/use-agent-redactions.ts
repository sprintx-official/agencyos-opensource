import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { AgentRedaction, AgentReviewInput } from '@agencyos/types'
import { agentRedactionsSchema } from '@agencyos/validation'
import { toast } from 'sonner'
import { api, extractErrorMessage } from '@/shared/lib/api'

interface SavedReview {
  content: string
  contentDigest: string
  review: AgentReviewInput
}

export function useAgentRedactions(messageId: string, content: string) {
  const client = useQueryClient()
  const queryKey = ['import-agent-review', messageId]
  const endpoint = `/import/messages/${messageId}/agent-review`
  const busy = useIsMutating({ mutationKey: ['import-agent-review-write', messageId] }) > 0
  const query = useQuery<SavedReview>({
    queryKey,
    queryFn: async () => (await api.get(endpoint)).data.data,
    staleTime: 30_000,
  })
  const current = query.data?.content === content ? query.data : undefined
  const mutation = useMutation({
    mutationKey: ['import-agent-review-write', messageId],
    mutationFn: async ({ range, restore }: { range: AgentRedaction; restore: boolean }) => {
      const latest = (await api.get(endpoint)).data.data as SavedReview
      if (latest.content !== content)
        throw new Error('Message changed. Reload before editing hidden text.')
      if (range.start < 0 || range.end > Array.from(content).length || range.end <= range.start) {
        throw new Error('Select text inside this message.')
      }
      const matching = latest.review.redactions.some(
        (item) => item.start === range.start && item.end === range.end,
      )
      if (restore && !matching)
        throw new Error('Hidden passages changed. Review the latest highlights.')
      const redactions = agentRedactionsSchema.parse(
        restore
          ? latest.review.redactions.filter(
              (item) => item.start !== range.start || item.end !== range.end,
            )
          : [...latest.review.redactions, range],
      )
      const review = { ...latest.review, redactions, approved: false }
      await api.patch(endpoint, { ...review, contentDigest: latest.contentDigest })
      return { ...latest, review }
    },
    onSuccess: (saved, { restore }) => {
      client.setQueryData(queryKey, saved)
      void client.invalidateQueries({ queryKey: ['bulk-agent-review'] })
      toast.success(
        restore
          ? 'Text restored. Approve the updated message for agents.'
          : 'Text hidden. Approve the updated message for agents.',
      )
    },
    onError: (error) => {
      toast.error(extractErrorMessage(error, 'Could not save hidden text. Reload and try again.'))
      void client.invalidateQueries({ queryKey })
    },
  })
  return {
    redactions: current?.review.redactions ?? [],
    ready: !!current,
    error: query.isError || (!!query.data && !current),
    busy,
    change: async (range: AgentRedaction, restore: boolean) => {
      if (
        busy ||
        !current ||
        client.isMutating({ mutationKey: ['import-agent-review-write', messageId] })
      )
        return false
      try {
        await mutation.mutateAsync({ range, restore })
        return true
      } catch {
        return false
      }
    },
  }
}
