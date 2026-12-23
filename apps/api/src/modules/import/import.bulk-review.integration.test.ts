import { afterAll, expect, it, vi } from 'vitest'
import { randomUUID } from 'node:crypto'
vi.mock('../../shared/lib/llm-parser-model', () => ({ runImportParse: vi.fn() }))
import { runImportParse } from '../../shared/lib/llm-parser-model'
import { prismaHard as db } from '../../shared/lib/prisma'
import { reviewConversation, listConversationReviews } from './import.bulk-review-service'
import { agentMessageContent, createAgentReview } from './import.agent-review'

afterAll(() => db.$disconnect())
it.skipIf(process.env.RUN_BULK_REVIEW_DB_TESTS !== '1')(
  'persists AI suggestions safely in PostgreSQL without changing source text or existing approval',
  async () => {
    const prefix = randomUUID()
    const owner = await db.user.create({
      data: {
        email: `bulk-review-${prefix}@example.test`,
        passwordHash: 'fixture-only',
        firstName: 'Bulk review',
        lastName: 'QA',
        role: 'OWNER',
      },
    })
    const conversation = await db.conversation.create({
      data: { type: 'IMPORTED', createdById: owner.id },
    })
    const raw = '🚀 Build login. Pay £600. Ship Friday.'
    const mixed = await db.message.create({
      data: {
        conversationId: conversation.id,
        content: raw,
        platform: 'FIVERR',
        senderType: 'EXTERNAL',
        sentAt: new Date(),
        metadata: { keep: 'original' },
      },
    })
    const approved = await db.message.create({
      data: {
        conversationId: conversation.id,
        content: 'Already reviewed requirement',
        platform: 'FIVERR',
        senderType: 'EXTERNAL',
        sentAt: new Date(),
        metadata: {
          agentReview: createAgentReview(
            'Already reviewed requirement',
            { approved: true, redactions: [] },
            owner.id,
          ),
        },
      },
    })
    const offer = await db.message.create({
      data: {
        conversationId: conversation.id,
        content: 'Custom offer £600',
        messageType: 'SYSTEM',
        platform: 'FIVERR',
        senderType: 'EXTERNAL',
        sentAt: new Date(),
        metadata: { systemCardType: 'CUSTOM_OFFER' },
      },
    })
    try {
      vi.mocked(runImportParse).mockImplementation(async ({ prompt }) => {
        expect(prompt).not.toContain('Already reviewed requirement')
        expect(prompt).not.toContain('Custom offer £600')
        return JSON.stringify({ messages: [{ index: 0, commercial_quotes: ['Pay £600.'] }] })
      })
      expect(
        await reviewConversation({
          conversationId: conversation.id,
          requestedById: owner.id,
          before: new Date().toISOString(),
        }),
      ).toEqual({ suggested: 1, skipped: 1, failed: 0 })
      const saved = await db.message.findUniqueOrThrow({ where: { id: mixed.id } })
      expect(saved.content).toBe(raw)
      expect(saved.metadata).toMatchObject({
        keep: 'original',
        agentReview: {
          status: 'pending',
          detectionStatus: 'complete',
          redactions: [{ start: 15, end: 24 }],
        },
      })
      expect(agentMessageContent({ ...saved, conversationType: 'IMPORTED' })).toBeNull()
      const page = await listConversationReviews(conversation.id)
      expect(page.messages).toHaveLength(2)
      expect(page.messages.find((m) => m.id === approved.id)?.review.approved).toBe(true)
      expect(page.messages.find((m) => m.id === mixed.id)?.review.approved).toBe(false)
      expect((await db.message.findUniqueOrThrow({ where: { id: approved.id } })).metadata).toEqual(
        approved.metadata,
      )
    } finally {
      await db.message.deleteMany({ where: { id: { in: [mixed.id, approved.id, offer.id] } } })
      await db.conversation.delete({ where: { id: conversation.id } })
      await db.user.delete({ where: { id: owner.id } })
    }
  },
  30_000,
)
