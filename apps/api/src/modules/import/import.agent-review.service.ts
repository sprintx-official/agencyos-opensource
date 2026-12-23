import { agentReviewInputSchema } from '@agencyos/validation'
import type { AgentReviewInput } from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { HttpError, badRequest, notFound } from '../../shared/lib/http-error'
import { getConversationWithAuth } from './import.conversations-service'
import { createAgentReview } from './import.agent-review'

type Viewer = { userId: string; role: string }
type ReviewInput = AgentReviewInput & { contentDigest: string }
type MessageMetadata = {
  agentReview?: {
    redactions?: unknown
    status?: string
    detectionStatus?: string
    contentDigest?: string
  }
} | null

const staleReview = () =>
  new HttpError(409, 'STALE_REVIEW', 'Message changed. Reload and review it again.')

export async function loadReviewMessage(messageId: string, viewer: Viewer) {
  const message = await prisma.message.findFirst({
    where: { id: messageId, deletedAt: null, conversation: { type: 'IMPORTED' } },
  })
  const allowed =
    message && (await getConversationWithAuth(message.conversationId, viewer.role, viewer.userId))
  if (!allowed) throw notFound('Message not found')
  return message
}

export function getAgentReviewView(message: { content: string; metadata?: MessageMetadata }) {
  const pending = createAgentReview(message.content, undefined, '')
  const stored = message.metadata?.agentReview
  const parsed = agentReviewInputSchema.safeParse({
    redactions: stored?.redactions,
    approved: stored?.status === 'approved',
    detectionStatus: stored?.detectionStatus,
  })
  const current =
    stored?.contentDigest === pending.contentDigest &&
    parsed.success &&
    parsed.data.redactions.every((range) => range.end <= Array.from(message.content).length)
  return {
    content: message.content,
    contentDigest: pending.contentDigest,
    review:
      current && parsed.success
        ? parsed.data
        : { redactions: [], approved: false, detectionStatus: 'failed' },
  }
}

export async function saveAgentReview(
  message: { id: string; content: string; updatedAt: Date; metadata?: MessageMetadata },
  input: ReviewInput,
  userId: string,
) {
  if (input.redactions.some((range) => range.end > Array.from(message.content).length)) {
    throw badRequest('INVALID_INPUT', 'Redaction is outside the message text')
  }
  const review = createAgentReview(message.content, input, userId)
  if (review.contentDigest !== input.contentDigest) throw staleReview()

  const saved = await prisma.message.updateMany({
    where: { id: message.id, updatedAt: message.updatedAt, deletedAt: null },
    data: { metadata: { ...message.metadata, agentReview: review } },
  })
  if (!saved.count) throw staleReview()
  return review
}
