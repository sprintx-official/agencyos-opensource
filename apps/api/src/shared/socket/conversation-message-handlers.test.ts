import { beforeEach, describe, expect, it, vi } from 'vitest'

const accessMock = vi.hoisted(() => ({ checkConversationAccess: vi.fn() }))

vi.mock('../lib/conversation-access', () => accessMock)
vi.mock('./conversation-message-action-handlers', () => ({
  registerConversationActionHandlers: vi.fn(),
}))
vi.mock('./conversation-read-handlers', () => ({
  registerConversationReadHandlers: vi.fn(),
}))

import { registerConversationMessageHandlers } from './conversation-message-handlers'

describe('client conversation message handlers', () => {
  beforeEach(() => vi.clearAllMocks())

  it('registers client chat handlers and rejects a forbidden send', async () => {
    const handlers = new Map<string, (...args: never[]) => unknown>()
    const socket = {
      userId: 'client-1',
      userRole: 'CLIENT',
      on: vi.fn((event: string, handler: (...args: never[]) => unknown) => {
        handlers.set(event, handler)
      }),
    }
    accessMock.checkConversationAccess.mockResolvedValue({
      ok: false,
      conversation: null,
      reason: 'forbidden',
    })
    registerConversationMessageHandlers({} as never, socket as never)

    const callback = vi.fn()
    await handlers.get('chat:send')?.(
      { conversationId: 'project-chat-1', content: 'hello' } as never,
      callback as never,
    )

    expect(callback).toHaveBeenCalledWith({ ok: false, error: 'forbidden' })
  })
})
