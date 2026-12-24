import { BD_ROLES, type AgentReviewInput, type ParsedMessage } from '@agencyos/types'
import { agentReviewInputSchema } from '@agencyos/validation'
import { effectiveRole } from '../../shared/access/access-state'
import { prisma } from '../../shared/lib/prisma'
import { getConversationWithAuth } from './import.conversations-service'
import { agentMessageContent, createAgentReview } from './import.agent-review'
import { detectCommercialMessages } from './import.commercial-detection'

interface ReviewMessage {
  id: string
  content: string
  metadata: unknown
  updatedAt: Date
  sentAt: Date
  externalSenderName: string | null
}

function metadataObject(metadata: unknown): Record<string, unknown> {
  return metadata && typeof metadata === 'object' && !Array.isArray(metadata)
    ? (metadata as Record<string, unknown>)
    : {}
}

function reviewSnapshot(content: string, metadata: unknown) {
  const pending = createAgentReview(content, undefined, '')
  const stored = metadataObject(metadataObject(metadata).agentReview)
  const parsed = agentReviewInputSchema.safeParse({
    redactions: stored.redactions,
    approved: agentMessageContent({ content, metadata, conversationType: 'IMPORTED' }) !== null,
    detectionStatus: stored.detectionStatus,
  })
  const review: AgentReviewInput =
    stored.version === 1 &&
    stored.contentDigest === pending.contentDigest &&
    parsed.success &&
    parsed.data.redactions.every((r) => r.end <= Array.from(content).length)
      ? parsed.data
      : { redactions: [], approved: false, detectionStatus: 'failed' }
  return { contentDigest: pending.contentDigest, review }
}

export async function requireReviewAccess(conversationId: string, userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId, deletedAt: null },
    select: { role: true, status: true },
  })
  const role = user && effectiveRole(userId, user.role, 'importChat')
  if (!role || user.status !== 'ACTIVE' || !['OWNER', ...BD_ROLES].includes(role)) {
    throw new Error('Reviewer unavailable')
  }
  const conversation = await getConversationWithAuth(conversationId, role, userId)
  if (conversation?.type !== 'IMPORTED') throw new Error('Conversation unavailable')
}

const select = {
  id: true,
  content: true,
  metadata: true,
  updatedAt: true,
  sentAt: true,
  externalSenderName: true,
}
const textWhere = (conversationId: string) => ({
  conversationId,
  deletedAt: null,
  messageType: 'TEXT',
  content: { not: '' },
})

export async function listConversationReviews(conversationId: string, cursor?: string) {
  const rows: ReviewMessage[] = await prisma.message.findMany({
    where: { ...textWhere(conversationId), ...(cursor && { id: { gt: cursor } }) },
    orderBy: { id: 'asc' },
    take: 21,
    select,
  })
  const messages = rows.slice(0, 20).map((row) => ({
    id: row.id,
    content: row.content,
    sentAt: row.sentAt.toISOString(),
    senderName: row.externalSenderName ?? 'Team',
    ...reviewSnapshot(row.content, row.metadata),
  }))
  return { messages, nextCursor: rows.length > 20 ? messages.at(-1)!.id : null }
}

export async function reviewConversation(data: {
  conversationId: string
  requestedById: string
  before: string
}) {
  const result = { suggested: 0, failed: 0, skipped: 0 }
  let cursor: string | undefined
  while (true) {
    await requireReviewAccess(data.conversationId, data.requestedById)
    const rows: ReviewMessage[] = await prisma.message.findMany({
      where: {
        ...textWhere(data.conversationId),
        createdAt: { lte: new Date(data.before) },
        ...(cursor && { id: { gt: cursor } }),
      },
      orderBy: { id: 'asc' },
      take: 30,
      select,
    })
    if (!rows.length) return result
    cursor = rows.at(-1)!.id
    const pending = rows.filter((row) => {
      const { review } = reviewSnapshot(row.content, row.metadata)
      if (review.approved || review.detectionStatus === 'complete') {
        result.skipped++
        return false
      }
      return true
    })
    if (!pending.length) continue
    const messages: ParsedMessage[] = pending.map((row) => ({
      content: row.content,
      senderName: '',
      sentAt: null,
      confidence: 'HIGH',
      platform: 'OTHER',
    }))
    await detectCommercialMessages(messages)
    await requireReviewAccess(data.conversationId, data.requestedById)
    for (const [index, row] of pending.entries()) {
      const prior = reviewSnapshot(row.content, row.metadata).review
      const suggestion = messages[index].agentReview
      const review = createAgentReview(
        row.content,
        {
          redactions: [...prior.redactions, ...(suggestion?.redactions ?? [])],
          approved: false,
          detectionStatus: suggestion?.detectionStatus ?? 'failed',
        },
        '',
      )
      const saved = await prisma.message.updateMany({
        where: {
          id: row.id,
          conversationId: data.conversationId,
          deletedAt: null,
          content: row.content,
          updatedAt: row.updatedAt,
          metadata: { equals: row.metadata },
          conversation: { type: 'IMPORTED', deletedAt: null },
        },
        data: { metadata: { ...metadataObject(row.metadata), agentReview: review } },
      })
      if (!saved.count) result.skipped++
      else if (review.detectionStatus === 'complete') result.suggested++
      else result.failed++
    }
  }
}
