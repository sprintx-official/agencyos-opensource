import { beforeEach, describe, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ findMessage: vi.fn(), update: vi.fn() }))
vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    $transaction: vi.fn(async (fn: (tx: unknown) => unknown) =>
      fn({ message: { update: mocks.update } }),
    ),
    message: { update: mocks.update },
  },
}))
vi.mock('../chat-sync/seq', () => ({ bumpUpdatedSeq: vi.fn(async () => 1n) }))
vi.mock('./import.conversations-service', () => ({
  findImportedMessage: mocks.findMessage,
  addMessageToConversation: vi.fn(),
  messageDetailInclude: {},
}))
vi.mock('../../shared/lib/avatar', () => ({ signAllAvatars: (value: unknown) => value }))
import { updateImportedMessage } from './import.message-service'
import { buildMessageData } from './import.transaction-helpers'
import { agentMessageContent } from './import.agent-review'

describe('import review write safety', () => {
  beforeEach(() => vi.clearAllMocks())

  it('invalidates approval on a content edit and ignores forged review metadata on ordinary edits', async () => {
    mocks.findMessage.mockResolvedValue({
      id: 'message',
      content: 'old',
      updatedAt: new Date(),
      conversation: { type: 'IMPORTED' },
      metadata: { agentReview: { status: 'pending' }, description: 'keep' },
    })
    mocks.update.mockImplementation(async ({ data }) => data)
    await updateImportedMessage('message', 'reviewer', {
      metadata: { agentReview: { status: 'approved', reviewedById: 'forged' } },
    })
    expect(mocks.update.mock.calls[0][0].data.metadata.agentReview.status).toBe('pending')
    await updateImportedMessage('message', 'reviewer', { content: 'new' })
    expect(mocks.update.mock.calls[1][0].data.metadata).toEqual({ description: 'keep' })
  })

  it('does not approve a file-only fallback filename that was absent from reviewed content', () => {
    const [row] = buildMessageData(
      [
        {
          senderName: 'Client',
          content: '',
          sentAt: null,
          confidence: 'HIGH',
          platform: 'FIVERR',
          messageType: 'FILE',
          attachmentRefs: ['Our $2000 quote.pdf'],
          agentReview: { approved: true, redactions: [] },
        },
      ],
      {},
      {},
      {},
      { id: 'conversation' },
      { id: 'batch' },
      'FIVERR',
      'account',
      null,
      null,
      ['hash'],
      'reviewer',
    )
    expect(agentMessageContent({ ...row, conversationType: 'IMPORTED' })).toBeNull()
    expect(row.metadata.agentReview.status).toBe('pending')
  })

  it('rejects an in-flight edit after a newer review decision instead of restoring old metadata', async () => {
    const oldVersion = new Date('2026-10-21T00:00:00.000Z')
    const newVersion = new Date('2026-10-21T00:01:00.000Z')
    const snapshot = {
      id: 'message',
      content: 'Build login. Price $50.',
      updatedAt: oldVersion,
      conversation: { type: 'IMPORTED' },
      metadata: { agentReview: { status: 'approved' } },
    }
    mocks.findMessage.mockResolvedValue(snapshot)
    mocks.update.mockImplementation(async ({ where, data }) => {
      if (where.updatedAt && where.updatedAt.getTime() !== newVersion.getTime()) {
        throw Object.assign(new Error('Newer review exists'), { code: 'P2025' })
      }
      return { ...snapshot, ...data }
    })
    const result = await updateImportedMessage('message', 'reviewer', {
      metadata: { description: 'new details' },
    })
    expect(result).toEqual({ error: 'STALE_MESSAGE' })
  })
})
