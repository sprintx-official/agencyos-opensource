import { describe, expect, it } from 'vitest'
import { conversationVisibilityWhere } from './conversation-visibility'

describe('conversationVisibilityWhere', () => {
  it.each(['OWNER', 'BD', 'BUILDER', 'TEAM_LEAD', 'HR'])(
    'requires %s users to be channel members',
    (role) => {
      const where = conversationVisibilityWhere('user-1', role)

      expect(where.OR).toContainEqual({
        type: 'CHANNEL',
        members: { some: { userId: 'user-1' } },
      })
      expect(where.OR).not.toContainEqual({ type: 'CHANNEL' })
    },
  )

  it('limits HR project chats to projects they are members of', () => {
    const where = conversationVisibilityWhere('user-1', 'HR')

    expect(where.OR).toContainEqual({
      type: 'PROJECT_CHAT',
      project: { members: { some: { userId: 'user-1' } } },
    })
    expect(where.OR).not.toContainEqual({ type: { in: ['IMPORTED', 'PROJECT_CHAT'] } })
  })

  it('does not leave unsupported roles unrestricted', () => {
    expect(conversationVisibilityWhere('user-1', 'CLIENT')).toEqual({ id: { in: [] } })
  })
})
