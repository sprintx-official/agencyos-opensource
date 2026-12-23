import { beforeEach, describe, expect, it, vi } from 'vitest'

const prisma = vi.hoisted(() => ({
  platformHandle: { findUnique: vi.fn() },
  account: { findFirst: vi.fn() },
  conversation: { findFirst: vi.fn() },
  message: { findMany: vi.fn() },
}))
const commitImport = vi.hoisted(() => vi.fn())
const storeImportedMessageAttachment = vi.hoisted(() => vi.fn())

vi.mock('../../shared/lib/prisma', () => ({ prisma }))
vi.mock('./import.transaction-service', () => ({ commitImport }))
vi.mock('../uploads/import-attachment-store.service', () => ({ storeImportedMessageAttachment }))

import { importFiverrConversation } from './import.fiverr-mcp.service'
import { computeContentHash } from './import.service'

const png = () => new Response(new Uint8Array([1, 2]), { headers: { 'content-type': 'image/png' } })

beforeEach(() => {
  vi.clearAllMocks()
  prisma.platformHandle.findUnique.mockResolvedValue(null)
  prisma.conversation.findFirst.mockResolvedValue(null)
  prisma.message.findMany.mockResolvedValue([])
})

describe('importFiverrConversation', () => {
  it('creates a new client account and maps senders', async () => {
    commitImport.mockResolvedValue({
      accountId: 'acc-new',
      conversationId: 'conv-1',
      createdAccountId: 'acc-new',
      projectId: null,
      messageCount: 2,
    })

    const result = await importFiverrConversation(
      {
        clientUsername: 'client1',
        clientName: 'Client One',
        messages: [
          { id: 'm1', senderUsername: 'client1', text: 'hello', sentAt: '2026-12-01T00:00:00Z' },
          { id: 'm2', senderUsername: 'seller1', text: 'hi', sentAt: '2026-12-01T00:01:00Z' },
        ],
      },
      'user-1',
    )

    const body = commitImport.mock.calls[0][0]
    expect(body.newAccount).toMatchObject({ name: 'Client One', contactName: 'client1' })
    expect(body.accountHandle).toBe('client1')
    expect(body.participantMappings).toEqual({
      client1: { type: 'CLIENT_CONTACT', id: null },
      seller1: { type: 'TEAM_MEMBER', id: 'user-1' },
    })
    expect(result).toMatchObject({
      createdAccount: true,
      importedCount: 2,
      conversationId: 'conv-1',
    })
  })

  it('skips messages already imported by Fiverr id and imports nothing when all are known', async () => {
    prisma.platformHandle.findUnique.mockResolvedValueOnce({
      accountContact: { id: 'contact-1', accountId: 'acc-1', deletedAt: null },
    })
    prisma.conversation.findFirst.mockResolvedValueOnce({ id: 'conv-1' })
    prisma.message.findMany.mockResolvedValueOnce([
      {
        contentHash: 'other',
        content: 'edited',
        sentAt: null,
        metadata: { externalMessageId: 'm1' },
      },
    ])

    const result = await importFiverrConversation(
      {
        clientUsername: 'client1',
        messages: [
          { id: 'm1', senderUsername: 'client1', text: 'hello', sentAt: '2026-12-01T00:00:00Z' },
        ],
      },
      'user-1',
    )

    expect(commitImport).not.toHaveBeenCalled()
    expect(result).toMatchObject({ accountId: 'acc-1', importedCount: 0, skippedDuplicateCount: 1 })
  })

  it('saves downloadable files on the imported message and reports the rest', async () => {
    prisma.platformHandle.findUnique.mockResolvedValueOnce({
      accountContact: { id: 'contact-1', accountId: 'acc-1', deletedAt: null },
    })
    commitImport.mockResolvedValue({
      accountId: 'acc-1',
      conversationId: 'conv-1',
      createdAccountId: null,
      projectId: 'proj-1',
      messageCount: 1,
    })
    const sentAt = '2026-12-01T00:00:00.000Z'
    const hash = computeContentHash('client1', '', sentAt, ['logo.png', 'hidden.zip'])
    prisma.message.findMany.mockResolvedValueOnce([{ id: 'msg-1', contentHash: hash }])

    const result = await importFiverrConversation(
      {
        clientUsername: 'client1',
        messages: [
          {
            id: 'm1',
            senderUsername: 'client1',
            text: null,
            sentAt,
            files: [
              { name: 'logo.png', url: 'https://files.fiverr.com/logo.png' },
              { name: 'hidden.zip' },
            ],
          },
        ],
      },
      'user-1',
      vi.fn(async () => png()) as never,
    )

    expect(storeImportedMessageAttachment).toHaveBeenCalledWith(
      expect.objectContaining({
        messageId: 'msg-1',
        fileName: 'logo.png',
        mimeType: 'image/png',
        accountId: 'acc-1',
        projectId: 'proj-1',
      }),
    )
    expect(result).toMatchObject({
      filesSaved: 1,
      filesFailed: [],
      filesUnavailable: ['hidden.zip'],
    })
  })
})
