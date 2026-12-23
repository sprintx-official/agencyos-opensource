import { describe, expect, it, vi } from 'vitest'
import { findJoinableIncomingCall } from './incoming-call-validation'
import type { IncomingCall } from '../store/huddle-store'

const localIncoming: IncomingCall = {
  huddleId: 'huddle-1',
  conversationId: 'conversation-1',
  conversationName: 'General',
  projectId: null,
  startedBy: { id: 'user-1', name: 'Ada Lovelace', avatarUrl: null },
  receivedAt: 1_000,
}

describe('incoming call validation', () => {
  it('uses a local incoming huddle without hitting the network', async () => {
    const fetchIncoming = vi.fn()

    const result = await findJoinableIncomingCall({
      huddleId: 'huddle-1',
      conversationId: 'conversation-1',
      localIncomingCalls: [localIncoming],
      fetchIncoming,
    })

    expect(result).toEqual(localIncoming)
    expect(fetchIncoming).not.toHaveBeenCalled()
  })

  it('fetches current incoming huddles before opening a notification deep link', async () => {
    const fetchIncoming = vi.fn(async () => [
      {
        huddleId: 'huddle-2',
        conversationId: 'conversation-2',
        conversationName: 'Sales',
        projectId: null,
        startedBy: { id: 'user-2', name: 'Grace Hopper', avatarUrl: null },
      },
    ])

    const result = await findJoinableIncomingCall({
      huddleId: 'huddle-1',
      conversationId: 'conversation-1',
      localIncomingCalls: [],
      fetchIncoming,
    })

    expect(result).toBeNull()
  })
})
