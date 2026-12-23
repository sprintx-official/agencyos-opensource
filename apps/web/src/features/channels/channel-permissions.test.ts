import { describe, expect, it } from 'vitest'
import type { ConversationInfo, UserRole } from '@agencyos/types'
import { canCreateChannelForRole, canManageChannelForUser } from './channel-permissions'

describe('channel permissions', () => {
  it.each<UserRole>(['OWNER', 'BD', 'BD_INTERN', 'BUILDER', 'TEAM_LEAD', 'HR'])(
    'allows %s to create channels',
    (role) => expect(canCreateChannelForRole(role)).toBe(true),
  )

  it('blocks clients and signed-out users from creating channels', () => {
    expect(canCreateChannelForRole('CLIENT')).toBe(false)
    expect(canCreateChannelForRole(undefined)).toBe(false)
  })

  it('allows only the channel creator to manage it', () => {
    const channel = {
      type: 'CHANNEL',
      createdBy: { id: 'creator-1', firstName: 'Channel', lastName: 'Creator' },
    } as Pick<ConversationInfo, 'type' | 'createdBy'>

    expect(canManageChannelForUser(channel, 'creator-1')).toBe(true)
    expect(canManageChannelForUser(channel, 'global-owner')).toBe(false)
    expect(canManageChannelForUser(channel, undefined)).toBe(false)
  })

  it('does not grant management for non-channel conversations', () => {
    const direct = {
      type: 'DIRECT',
      createdBy: { id: 'creator-1', firstName: 'Channel', lastName: 'Creator' },
    } as Pick<ConversationInfo, 'type' | 'createdBy'>

    expect(canManageChannelForUser(direct, 'creator-1')).toBe(false)
    expect(canManageChannelForUser(null, 'creator-1')).toBe(false)
  })
})
