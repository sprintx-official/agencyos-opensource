import { describe, expect, it } from 'vitest'
import { canModerateCallParticipant } from './call-moderation'

describe('canModerateCallParticipant', () => {
  it('allows admins to moderate other participants only', () => {
    expect(
      canModerateCallParticipant({
        isAdmin: true,
        localUserId: 'admin-1',
        participantIdentity: 'user-2',
      }),
    ).toBe(true)
    expect(
      canModerateCallParticipant({
        isAdmin: true,
        localUserId: 'admin-1',
        participantIdentity: 'admin-1',
      }),
    ).toBe(false)
  })

  it('blocks non-admins and unknown local users', () => {
    expect(
      canModerateCallParticipant({
        isAdmin: false,
        localUserId: 'user-1',
        participantIdentity: 'user-2',
      }),
    ).toBe(false)
    expect(
      canModerateCallParticipant({
        isAdmin: true,
        localUserId: undefined,
        participantIdentity: 'user-2',
      }),
    ).toBe(false)
  })
})
