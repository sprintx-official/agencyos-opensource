import { describe, it, expect } from 'vitest'
import type { DeltaMessage } from './delta.service'
import { signMessageWithSeq } from '../../shared/socket/conversation-message-create'

function makeMessage(over: Partial<DeltaMessage>): DeltaMessage {
  return {
    id: 'm1',
    conversationId: 'c1',
    senderType: 'TEAM_MEMBER',
    senderId: null,
    accountContactId: null,
    externalSenderName: null,
    content: 'hi',
    platform: 'INTERNAL',
    messageType: 'TEXT',
    sentAt: new Date(),
    importedAt: null,
    importBatchId: null,
    deliverableId: null,
    projectId: null,
    accountId: null,
    isEdited: false,
    editedAt: null,
    editedById: null,
    metadata: {},
    contentHash: null,
    clientMessageId: null,
    serverSeq: null,
    updatedSeq: null,
    parentMessageId: null,
    alsoSendToMain: false,
    quotedMessageId: null,
    threadReplyCount: 0,
    lastThreadReplyAt: null,
    threadReplies: [],
    isPinned: false,
    pinnedAt: null,
    pinnedById: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    sender: null,
    reactions: [],
    ...over,
  } as DeltaMessage
}

describe('signMessageWithSeq', () => {
  it('converts bigint serverSeq/updatedSeq to number', async () => {
    const row = await signMessageWithSeq(makeMessage({ serverSeq: 42n, updatedSeq: 43n }))
    expect(row.serverSeq).toBe(42)
    expect(row.updatedSeq).toBe(43)
    expect(typeof row.serverSeq).toBe('number')
    expect(typeof row.updatedSeq).toBe('number')
  })

  it('preserves null seqs as null (not 0)', async () => {
    const row = await signMessageWithSeq(makeMessage({ serverSeq: null, updatedSeq: null }))
    expect(row.serverSeq).toBeNull()
    expect(row.updatedSeq).toBeNull()
  })

  it('carries the live wire relations (sender, reactions)', async () => {
    const row = await signMessageWithSeq(
      makeMessage({
        serverSeq: 7n,
        updatedSeq: 7n,
        reactions: [],
      }),
    )
    expect(row).toHaveProperty('sender')
    expect(row).toHaveProperty('reactions')
  })

  it('produces a JSON-serializable object (no raw bigint anywhere, incl. relations)', async () => {
    const row = await signMessageWithSeq(
      makeMessage({
        serverSeq: 7n,
        updatedSeq: 7n,
      }),
    )
    expect(() => JSON.stringify(row)).not.toThrow()
    expect(JSON.parse(JSON.stringify(row)).serverSeq).toBe(7)
  })
})
