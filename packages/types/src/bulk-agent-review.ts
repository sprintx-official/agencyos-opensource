import type { AgentReviewInput } from './agent-review'

export interface BulkAgentReviewMessage {
  id: string
  content: string
  contentDigest: string
  sentAt: string
  senderName: string
  review: AgentReviewInput
}

export interface BulkAgentReviewPage {
  messages: BulkAgentReviewMessage[]
  nextCursor: string | null
}

export interface BulkAgentReviewResult {
  suggested: number
  failed: number
  skipped: number
}
