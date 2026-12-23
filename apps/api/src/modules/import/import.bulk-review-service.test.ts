import { beforeEach, describe, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({
  rows: vi.fn(),
  save: vi.fn(),
  user: vi.fn(),
  access: vi.fn(),
  detect: vi.fn(),
}))
vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    message: { findMany: mocks.rows, updateMany: mocks.save },
    user: { findUnique: mocks.user },
  },
}))
vi.mock('./import.conversations-service', () => ({ getConversationWithAuth: mocks.access }))
vi.mock('./import.commercial-detection', () => ({ detectCommercialMessages: mocks.detect }))
import { createAgentReview, agentMessageContent } from './import.agent-review'
import { reviewConversation, listConversationReviews } from './import.bulk-review-service'

const data = { conversationId: 'c1', requestedById: 'u1', before: '2026-10-22T00:00:00Z' }
const content = '🚀 Build login. Pay £600. Ship Friday.'
const row = (id = 'm1', metadata: object = {}) => ({
  id,
  content,
  metadata,
  updatedAt: new Date('2026-10-21'),
  sentAt: new Date('2026-10-20'),
  externalSenderName: 'Client',
  messageType: 'TEXT',
})
beforeEach(() => {
  vi.resetAllMocks()
  mocks.user.mockResolvedValue({ id: 'u1', role: 'OWNER', status: 'ACTIVE' })
  mocks.access.mockResolvedValue({ id: 'c1', type: 'IMPORTED' })
  mocks.rows.mockResolvedValueOnce([row()]).mockResolvedValue([])
  mocks.save.mockResolvedValue({ count: 1 })
  mocks.detect.mockImplementation(async (messages) => {
    for (const m of messages)
      m.agentReview = {
        approved: false,
        detectionStatus: 'complete',
        redactions: [{ start: 15, end: 24 }],
      }
  })
})
describe('existing conversation commercial review', () => {
  it('stores pending suggestions, keeps requirements and originals, and grants no access', async () => {
    await expect(reviewConversation(data)).resolves.toEqual({ suggested: 1, failed: 0, skipped: 0 })
    const write = mocks.save.mock.calls[0][0]
    expect(write.data.content).toBeUndefined()
    expect(write.data.metadata.agentReview.status).toBe('pending')
    expect(
      agentMessageContent({ content, metadata: write.data.metadata, conversationType: 'IMPORTED' }),
    ).toBeNull()
    const approved = createAgentReview(
      content,
      { ...write.data.metadata.agentReview, approved: true },
      'u1',
    )
    expect(
      agentMessageContent({
        content,
        metadata: { agentReview: approved },
        conversationType: 'IMPORTED',
      }),
    ).toBe('🚀 Build login. [Commercial details removed.] Ship Friday.')
    expect(write.where).toMatchObject({
      content,
      updatedAt: row().updatedAt,
      metadata: { equals: {} },
    })
  })
  it('preserves current approvals and complete suggestions across retries', async () => {
    const review = createAgentReview(
      content,
      { approved: true, redactions: [], detectionStatus: 'complete' },
      'u1',
    )
    mocks.rows
      .mockReset()
      .mockResolvedValueOnce([
        row('m1', { agentReview: review }),
        row('m2', { agentReview: { ...review, status: 'pending' } }),
      ])
      .mockResolvedValue([])
    expect(await reviewConversation(data)).toEqual({ suggested: 0, failed: 0, skipped: 2 })
    expect(mocks.detect).not.toHaveBeenCalled()
    expect(mocks.save).not.toHaveBeenCalled()
  })
  it('preserves manual hidden passages and unrelated metadata', async () => {
    const review = createAgentReview(
      content,
      { approved: false, redactions: [{ start: 0, end: 1 }] },
      'u1',
    )
    mocks.rows
      .mockReset()
      .mockResolvedValueOnce([row('m1', { tag: 'keep', agentReview: review })])
      .mockResolvedValue([])
    await reviewConversation(data)
    expect(mocks.save.mock.calls[0][0].data.metadata).toMatchObject({
      tag: 'keep',
      agentReview: {
        redactions: [
          { start: 0, end: 1 },
          { start: 15, end: 24 },
        ],
        status: 'pending',
      },
    })
  })
  it('reports failed detection without approving a message', async () => {
    mocks.detect.mockImplementation(async (messages) => {
      for (const m of messages)
        m.agentReview = { approved: false, detectionStatus: 'failed', redactions: [] }
    })
    expect(await reviewConversation(data)).toEqual({ suggested: 0, failed: 1, skipped: 0 })
    expect(mocks.save.mock.calls[0][0].data.metadata.agentReview).toMatchObject({
      status: 'pending',
      detectionStatus: 'failed',
    })
  })
  it('does not overwrite concurrent content edits or human approvals', async () => {
    mocks.save.mockResolvedValue({ count: 0 })
    expect(await reviewConversation(data)).toEqual({ suggested: 0, failed: 0, skipped: 1 })
  })
  it('rechecks access after AI returns before storing suggestions', async () => {
    mocks.access.mockResolvedValueOnce({ id: 'c1', type: 'IMPORTED' }).mockResolvedValue(null)
    await expect(reviewConversation(data)).rejects.toThrow('Conversation unavailable')
    expect(mocks.save).not.toHaveBeenCalled()
  })
  it('rejects a disabled or demoted requester before reading chat text', async () => {
    mocks.user.mockResolvedValue({ role: 'BUILDER', status: 'ACTIVE' })
    await expect(reviewConversation(data)).rejects.toThrow('Reviewer unavailable')
    expect(mocks.rows).not.toHaveBeenCalled()
  })
  it('continues through bounded pages and excludes messages added after scan start', async () => {
    mocks.rows
      .mockReset()
      .mockResolvedValueOnce([row('m1')])
      .mockResolvedValueOnce([row('m2')])
      .mockResolvedValue([])
    expect(await reviewConversation(data)).toEqual({ suggested: 2, failed: 0, skipped: 0 })
    expect(mocks.rows.mock.calls[1][0]).toMatchObject({
      take: 30,
      where: { id: { gt: 'm1' }, createdAt: { lte: new Date(data.before) } },
    })
  })

  it('pages current review snapshots without attachments or other metadata', async () => {
    mocks.rows.mockReset().mockResolvedValue([row('m1', { secret: 'never return' })])
    const page = await listConversationReviews('c1')
    expect(page.messages[0]).toMatchObject({ id: 'm1', content, review: { approved: false } })
    expect(page.messages[0]).not.toHaveProperty('metadata')
    expect(page.messages[0]).not.toHaveProperty('attachments')
    expect(mocks.rows.mock.calls[0][0]).toMatchObject({ take: 21, where: { messageType: 'TEXT' } })
  })
})
