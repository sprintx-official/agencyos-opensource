import type { AgentReviewInput } from '@agencyos/types'
import { api } from '@/shared/lib/api'

export interface SavedAgentReviewData {
  content: string
  contentDigest: string
  review: AgentReviewInput
}

const endpoint = (messageId: string) => `/import/messages/${messageId}/agent-review`

export async function fetchAgentReview(messageId: string): Promise<SavedAgentReviewData> {
  return (await api.get(endpoint(messageId))).data.data
}

export async function saveAgentReview(
  messageId: string,
  draft: { review: AgentReviewInput; digest: string; base: string },
) {
  const latest = await fetchAgentReview(messageId)
  if (latest.contentDigest !== draft.digest || JSON.stringify(latest.review) !== draft.base) {
    throw new Error('Review changed. Reload before saving.')
  }
  await api.patch(endpoint(messageId), { ...draft.review, contentDigest: draft.digest })
}
