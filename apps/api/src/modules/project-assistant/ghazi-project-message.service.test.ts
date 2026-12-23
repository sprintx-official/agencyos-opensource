import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  findConversation: vi.fn(),
  findAttachments: vi.fn(),
  createAttachment: vi.fn(),
  updateAttachments: vi.fn(),
  createMessage: vi.fn(),
  signMessage: vi.fn(),
  emitMessage: vi.fn(),
  roomEmit: vi.fn(),
}))

vi.mock('../../shared/lib/prisma', () => ({
  prisma: {
    conversation: { findUnique: mocks.findConversation },
    attachment: {
      findMany: mocks.findAttachments,
      create: mocks.createAttachment,
      updateMany: mocks.updateAttachments,
    },
  },
}))
vi.mock('../../shared/socket', () => ({
  getIO: () => ({ to: () => ({ emit: mocks.roomEmit }) }),
}))
vi.mock('../../shared/socket/conversation-message-create', () => ({
  createMessageInTx: mocks.createMessage,
  emitMessageWithRefs: mocks.emitMessage,
  signMessageWithSeq: mocks.signMessage,
}))
vi.mock('../../shared/socket/conversation-message-shared', () => ({
  room: (id: string) => `conversation:${id}`,
}))

import { postGhaziProjectMessage } from './ghazi-project-message.service'
import { GHAZI_USER_ID } from './ghazi.constants'

const conversation = {
  id: 'conversation-1',
  type: 'PROJECT_CHAT',
  projectId: 'project-1',
  accountId: 'account-1',
  deletedAt: null,
}
const message = { id: 'message-1', conversationId: conversation.id, senderId: GHAZI_USER_ID }
const attachment = {
  id: 'attachment-1',
  fileName: 'status.png',
  fileSize: 1024,
  mimeType: 'image/png',
  storageKey: 'project/status.png',
  storageUrl: null,
  fileType: 'IMAGE',
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.findConversation.mockResolvedValue(conversation)
  mocks.findAttachments.mockResolvedValue([attachment])
  mocks.createAttachment.mockResolvedValue({ id: 'clone-1' })
  mocks.createMessage.mockResolvedValue({ deduped: false, message })
  mocks.signMessage.mockImplementation(async (value) => ({ ...value, signed: true }))
})

describe('Ghazi project message delivery', () => {
  it('posts as Ghazi with cloned attachments', async () => {
    const result = await postGhaziProjectMessage({
      conversationId: conversation.id,
      text: 'Please review the pending issues.',
      attachmentIds: ['attachment-1'],
    })

    expect(mocks.createMessage).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        senderId: GHAZI_USER_ID,
        content: 'Please review the pending issues.',
        messageType: 'FILE',
        metadata: expect.objectContaining({
          ai: true,
          files: [
            { fileId: 'clone-1', fileName: 'status.png', fileSize: 1024, mimeType: 'image/png' },
          ],
        }),
      }),
    )
    expect(mocks.updateAttachments).toHaveBeenCalledWith({
      where: { id: { in: ['clone-1'] } },
      data: { messageId: message.id },
    })
    expect(mocks.emitMessage).toHaveBeenCalled()
    expect(result?.message).toMatchObject({ id: message.id, signed: true })
  })

  it('skips financial attachments', async () => {
    mocks.findAttachments.mockResolvedValue([{ ...attachment, fileName: 'client-invoice.pdf' }])

    await postGhaziProjectMessage({
      conversationId: conversation.id,
      text: 'Here you go',
      attachmentIds: ['attachment-1'],
    })

    expect(mocks.createAttachment).not.toHaveBeenCalled()
    expect(mocks.createMessage).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ messageType: 'TEXT' }),
    )
  })

  it('returns null for a missing conversation', async () => {
    mocks.findConversation.mockResolvedValue(null)
    await expect(
      postGhaziProjectMessage({ conversationId: 'nope', text: 'hi' }),
    ).resolves.toBeNull()
  })
})
