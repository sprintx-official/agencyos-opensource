import { beforeEach, describe, expect, it, vi } from 'vitest'

const send = vi.hoisted(() => ({ sendConversationMessage: vi.fn() }))
const dms = vi.hoisted(() => ({ findOrCreateDm: vi.fn() }))
const logger = vi.hoisted(() => ({ info: vi.fn(), warn: vi.fn(), error: vi.fn() }))
const access = vi.hoisted(() => ({ checkConversationAccess: vi.fn() }))
const roles = vi.hoisted(() => ({ loadRecipientRoles: vi.fn() }))

vi.mock('../../../shared/lib/conversation-access', () => access)
vi.mock('../../notifications/notification-dispatcher', () => roles)
vi.mock('../../../shared/socket/conversation-message-send', () => send)
vi.mock('../../dms/dms.service', () => dms)
vi.mock('../../../shared/socket', () => ({ getIO: vi.fn(() => ({})) }))
vi.mock('../../../shared/lib/logger', () => ({ logger }))
vi.mock('../../../shared/lib/prisma', () => ({ prisma: {} }))
vi.mock('../mcp.audit', () => ({ writeAuditLog: vi.fn() }))

import { sendMessageTool } from './send-message'

const owner = { patId: 'p', userId: 'u1', role: 'OWNER', scopes: ['bd:read'] }
const conversationId = '00000000-0000-4000-8000-000000000001'
const toUserId = '00000000-0000-4000-8000-000000000002'
const parentId = '00000000-0000-4000-8000-000000000003'
const mentionId = '00000000-0000-4000-8000-000000000004'

function ackWith(result: unknown) {
  send.sendConversationMessage.mockImplementation(
    async (_io: unknown, _sender: unknown, _data: unknown, ack: (res: unknown) => void) => {
      ack(result)
    },
  )
}

const sent = {
  ok: true,
  message: { id: 'm1', conversationId, sentAt: '2026-11-27T10:00:00.000Z' },
}

describe('send_message', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    ackWith(sent)
    access.checkConversationAccess.mockResolvedValue({ ok: true })
    roles.loadRecipientRoles.mockResolvedValue(new Map([[mentionId, 'BUILDER']]))
  })

  it('refuses mentioning someone who cannot see the conversation', async () => {
    access.checkConversationAccess.mockResolvedValue({ ok: false, reason: 'forbidden' })

    const result = await sendMessageTool.run(
      { conversationId, text: '@Henry Ali hi', mentionUserIds: [mentionId] },
      owner,
    )

    expect(access.checkConversationAccess).toHaveBeenCalledWith(
      mentionId,
      'BUILDER',
      conversationId,
      'read',
    )
    expect(result).toMatchObject({
      ok: false,
      error: { code: 'invalid_input', details: { userIds: [mentionId] } },
    })
    expect(send.sendConversationMessage).not.toHaveBeenCalled()
  })

  it('refuses mentioning an unknown user', async () => {
    roles.loadRecipientRoles.mockResolvedValue(new Map())

    const result = await sendMessageTool.run(
      { conversationId, text: 'hi', mentionUserIds: [mentionId] },
      owner,
    )

    expect(result).toMatchObject({ ok: false, error: { code: 'invalid_input' } })
    expect(send.sendConversationMessage).not.toHaveBeenCalled()
  })

  it('refuses an idempotencyKey already used for a different message', async () => {
    ackWith({ ok: true, message: { ...sent.message, content: 'an earlier message' } })

    const result = await sendMessageTool.run(
      { conversationId, text: 'a new message', idempotencyKey: 'key-1' },
      owner,
    )

    expect(result).toMatchObject({ ok: false, error: { code: 'invalid_input' } })
  })

  it('treats a retried idempotencyKey with the same text as sent', async () => {
    ackWith({ ok: true, message: { ...sent.message, content: 'same text' } })

    const result = await sendMessageTool.run(
      { conversationId, text: 'same text', idempotencyKey: 'key-1' },
      owner,
    )

    expect(result).toMatchObject({ ok: true, data: { messageId: 'm1' } })
  })

  it('refuses connections without full owner read access', async () => {
    const result = await sendMessageTool.run(
      { conversationId, text: 'hi' },
      { ...owner, scopes: ['bd:read', 'bd:redact-finance'] },
    )

    expect(result).toMatchObject({ ok: false, error: { code: 'access_denied' } })
    expect(send.sendConversationMessage).not.toHaveBeenCalled()
  })

  it('requires exactly one of conversationId and toUserId', async () => {
    const both = await sendMessageTool.run({ conversationId, toUserId, text: 'hi' }, owner)
    const neither = await sendMessageTool.run({ text: 'hi' }, owner)

    expect(both).toMatchObject({ ok: false, error: { code: 'invalid_input' } })
    expect(neither).toMatchObject({ ok: false, error: { code: 'invalid_input' } })
    expect(send.sendConversationMessage).not.toHaveBeenCalled()
  })

  it('opens or reuses the DM for toUserId', async () => {
    dms.findOrCreateDm.mockResolvedValue({ id: conversationId })

    const result = await sendMessageTool.run({ toUserId, text: 'hi' }, owner)

    expect(dms.findOrCreateDm).toHaveBeenCalledWith('u1', toUserId)
    expect(send.sendConversationMessage).toHaveBeenCalledWith(
      expect.anything(),
      { userId: 'u1', role: 'OWNER' },
      expect.objectContaining({ conversationId, content: 'hi' }),
      expect.any(Function),
    )
    expect(result.ok).toBe(true)
  })

  it('refuses messaging yourself', async () => {
    dms.findOrCreateDm.mockRejectedValue(
      Object.assign(new Error('cannot DM yourself'), { status: 400 }),
    )

    const result = await sendMessageTool.run({ toUserId, text: 'hi' }, owner)

    expect(result).toMatchObject({ ok: false, error: { code: 'invalid_input' } })
    expect(send.sendConversationMessage).not.toHaveBeenCalled()
  })

  it('refuses imported client chats', async () => {
    ackWith({ ok: false, error: 'not-supported' })

    const result = await sendMessageTool.run({ conversationId, text: 'hi' }, owner)

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: 'access_denied',
        message: 'Client chats imported from Upwork or email are read-only',
      },
    })
  })

  it('hides DMs the owner is not in', async () => {
    ackWith({ ok: false, error: 'forbidden' })

    const result = await sendMessageTool.run({ conversationId, text: 'hi' }, owner)

    expect(result).toMatchObject({ ok: false, error: { code: 'not_found' } })
    expect(logger.warn).toHaveBeenCalled()
  })

  it('passes thread, mentions and idempotency key through', async () => {
    await sendMessageTool.run(
      {
        conversationId,
        text: '  @Henry Ali done  ',
        threadParentId: parentId,
        alsoSendToMain: true,
        mentionUserIds: [mentionId],
        idempotencyKey: 'key-1',
      },
      owner,
    )

    expect(send.sendConversationMessage.mock.calls[0][2]).toEqual({
      conversationId,
      content: '@Henry Ali done',
      parentMessageId: parentId,
      alsoSendToMain: true,
      mentions: { userIds: [mentionId], everyone: false, here: false },
      clientMessageId: 'key-1',
    })
  })

  it('returns the sent message and logs it', async () => {
    const result = await sendMessageTool.run({ conversationId, text: 'hi' }, owner)

    expect(result).toMatchObject({
      ok: true,
      data: { messageId: 'm1', conversationId, sentAt: '2026-11-27T10:00:00.000Z' },
    })
    if (!result.ok) throw new Error('expected ok')
    expect((result.data as { appUrl: string }).appUrl).toMatch(
      new RegExp(`/conversations/${conversationId}$`),
    )
    expect(logger.info).toHaveBeenCalledWith(
      expect.objectContaining({ messageId: 'm1', conversationId, patId: 'p' }),
      'mcp send_message sent',
    )
  })
})
