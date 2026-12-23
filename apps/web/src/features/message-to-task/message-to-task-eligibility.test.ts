import { describe, expect, it } from 'vitest'
import type { ChatMessage } from '@/shared/lib/chat-store'
import { canConvertMessageToTask } from './message-to-task-eligibility'

const message: ChatMessage = {
  id: 'message-1',
  conversationId: 'conversation-1',
  senderId: 'user-1',
  content: 'Prepare launch',
  messageType: 'TEXT',
  sentAt: '2026-08-20T10:00:00.000Z',
  sender: { id: 'user-1', firstName: 'Test', lastName: 'User' },
  reactions: [],
}

describe('canConvertMessageToTask', () => {
  it.each(['OWNER', 'BD', 'BD_INTERN', 'BUILDER'])(
    'allows the %s role for a sent text message',
    (role) => {
      expect(canConvertMessageToTask(role, message, { isPending: false, isErrored: false })).toBe(
        true,
      )
    },
  )
  it.each(['HR', 'CLIENT', undefined])('rejects the %s role', (role) => {
    expect(canConvertMessageToTask(role, message, { isPending: false, isErrored: false })).toBe(
      false,
    )
  })

  it.each([
    { patch: { messageType: 'SYSTEM' }, state: { isPending: false, isErrored: false } },
    {
      patch: { deletedAt: '2026-08-20T11:00:00.000Z' },
      state: { isPending: false, isErrored: false },
    },
    { patch: {}, state: { isPending: true, isErrored: false } },
    { patch: {}, state: { isPending: false, isErrored: true } },
  ])('rejects an unavailable message', ({ patch, state }) => {
    expect(canConvertMessageToTask('OWNER', { ...message, ...patch }, state)).toBe(false)
  })
})
