import { createHash } from 'node:crypto'
import { agentReviewInputSchema } from '@agencyos/validation'
import type { AgentReviewInput } from '@agencyos/types'

function digest(content: string) {
  return createHash('md5').update(content).digest('hex')
}

export function suggestAgentReview(content: string, quotes?: string[]): AgentReviewInput {
  const redactions: AgentReviewInput['redactions'] = []
  let failed = !Array.isArray(quotes)
  for (const quote of quotes ?? []) {
    if (!quote.trim() || !content.includes(quote)) {
      failed = true
      continue
    }
    let offset = 0
    while (offset <= content.length - quote.length) {
      const start = content.indexOf(quote, offset)
      if (start < 0) break
      const prefix = Array.from(content.slice(0, start)).length
      redactions.push({ start: prefix, end: prefix + Array.from(quote).length })
      offset = start + quote.length
    }
  }
  const parsed = agentReviewInputSchema.safeParse({ redactions, approved: false })
  return {
    redactions: parsed.success ? parsed.data.redactions : [],
    approved: false,
    detectionStatus: failed || !parsed.success ? 'failed' : 'complete',
  }
}

export function createAgentReview(
  content: string,
  input: AgentReviewInput | undefined,
  userId: string,
) {
  const review = agentReviewInputSchema.parse(input ?? { redactions: [], approved: false })
  if (review.redactions.some((range) => range.end > Array.from(content).length)) {
    throw new Error('Redaction is outside the message text')
  }
  return {
    version: 1,
    contentDigest: digest(content),
    redactions: review.redactions,
    status: review.approved ? 'approved' : 'pending',
    reviewedById: review.approved ? userId : null,
    reviewedAt: review.approved ? new Date().toISOString() : null,
    detectionStatus: review.detectionStatus ?? 'failed',
  }
}

export function agentMessageContent(input: {
  content: string
  metadata: unknown
  conversationType: string
}): string | null {
  if (input.conversationType !== 'IMPORTED') return input.content
  if (!input.metadata || typeof input.metadata !== 'object') return null
  const raw = (input.metadata as Record<string, unknown>).agentReview
  if (!raw || typeof raw !== 'object') return null
  const stored = raw as Record<string, unknown>
  if (
    stored.version !== 1 ||
    stored.status !== 'approved' ||
    !stored.reviewedById ||
    !stored.reviewedAt ||
    stored.contentDigest !== digest(input.content)
  )
    return null
  const parsed = agentReviewInputSchema.safeParse({ redactions: stored.redactions, approved: true })
  if (!parsed.success) return null
  const characters = Array.from(input.content)
  if (parsed.data.redactions.some((range) => range.end > characters.length)) return null
  let offset = 0
  let text = ''
  for (const range of parsed.data.redactions) {
    text += characters.slice(offset, range.start).join('') + '[Commercial details removed.]'
    offset = range.end
  }
  return text + characters.slice(offset).join('')
}
