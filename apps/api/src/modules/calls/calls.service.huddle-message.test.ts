import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  mocks,
  huddleCreateMock,
  huddleFindFirstMock,
  waitForSideEffects,
  applyDefaultMocks,
} from './calls.service.test-support'
import { ensureHuddleStartedMessage } from './calls.huddle-state'
import { joinOrStartHuddle } from './calls.service'

describe('HUDDLE_STARTED message call kind', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    applyDefaultMocks()
    huddleFindFirstMock.mockResolvedValue(null)
    mocks.txFindFirst.mockResolvedValue(null)
    huddleCreateMock.mockImplementation(async ({ data }) => ({
      ...data,
      status: 'ACTIVE',
      startedAt: new Date('2026-06-15T12:00:00.000Z'),
    }))
  })

  it.each([
    ['video', 'video'],
    ['audio', 'audio'],
    [undefined, 'audio'],
  ] as const)(
    'records %s starts as callKind %s in the message metadata',
    async (kind, expected) => {
      await joinOrStartHuddle({
        userId: 'user-1',
        role: 'OWNER',
        conversationId: 'conversation-1',
        kind,
      })

      await waitForSideEffects(() => {
        expect(ensureHuddleStartedMessage).toHaveBeenCalledWith(
          expect.objectContaining({ metadata: { callKind: expected } }),
        )
      })
    },
  )
})
