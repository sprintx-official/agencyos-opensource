import { describe, expect, it } from 'vitest'
import type { ChatMessage } from '@/shared/lib/chat-store'
import { canSetMessageReminder } from './message-reminder-eligibility'

const message = {
  id: 'message-1',
  messageType: 'TEXT',
  deletedAt: null,
} as ChatMessage

describe('canSetMessageReminder', () => {
  it.each(['OWNER', 'BD', 'BD_INTERN', 'HR', 'BUILDER'])('allows sent messages for %s', (role) => {
    expect(canSetMessageReminder(role, message, { isPending: false, isErrored: false })).toBe(true)
  })

  it.each(['CLIENT', 'TEAM_LEAD', null])('rejects unsupported role %s', (role) => {
    expect(canSetMessageReminder(role, message, { isPending: false, isErrored: false })).toBe(false)
  })

  it.each([
    [{ messageType: 'SYSTEM' }, { isPending: false, isErrored: false }],
    [{ deletedAt: '2026-08-20T12:00:00.000Z' }, { isPending: false, isErrored: false }],
    [{}, { isPending: true, isErrored: false }],
    [{}, { isPending: false, isErrored: true }],
  ])('rejects unavailable messages', (messagePatch, state) => {
    expect(canSetMessageReminder('OWNER', { ...message, ...messagePatch }, state)).toBe(false)
  })
})
