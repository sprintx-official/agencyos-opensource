import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { AgentReviewInput } from '@agencyos/types'
import { toast } from 'sonner'
import { api, extractErrorMessage } from '@/shared/lib/api'

interface SavedReview {
  content: string
  contentDigest: string
  review: AgentReviewInput
}

export function useApproveAgentMessage(messageId: string, content?: string) {
  const client = useQueryClient()
  const saving = useIsMutating({ mutationKey: ['import-agent-review-write', messageId] }) > 0
  const endpoint = `/import/messages/${messageId}/agent-review`
  const { data: cached } = useQuery<SavedReview>({
    queryKey: ['import-agent-review', messageId],
    queryFn: async () => (await api.get(endpoint)).data.data,
    enabled: false,
  })
  const approved =
    !!cached?.review.approved && (content === undefined || cached.content === content)

  const mutation = useMutation({
    mutationKey: ['import-agent-review-write', messageId],
    mutationFn: async () => {
      const data = (await api.get(endpoint)).data.data as SavedReview
      if (content !== undefined && data.content !== content) {
        throw new Error('Message changed. Reload the conversation before approving.')
      }
      await api.patch(endpoint, {
        ...data.review,
        approved: true,
        contentDigest: data.contentDigest,
      })
      return { ...data, review: { ...data.review, approved: true } }
    },
    onSuccess: async (saved) => {
      client.setQueryData(['import-agent-review', messageId], saved)
      toast.success('Agent access approved. Existing hidden passages remain hidden.')
      await Promise.all([
        client.invalidateQueries({ queryKey: ['import-agent-review', messageId] }),
        client.invalidateQueries({ queryKey: ['bulk-agent-review'] }),
      ])
    },
    onError: (error) => {
      toast.error(
        extractErrorMessage(error, 'Could not approve. Reload and review this message again.'),
      )
    },
  })

  function approve() {
    if (
      saving ||
      approved ||
      client.isMutating({ mutationKey: ['import-agent-review-write', messageId] })
    )
      return
    mutation.mutate()
  }

  return { approve, saving, approved }
}
