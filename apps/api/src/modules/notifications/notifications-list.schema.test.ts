import { describe, expect, it } from 'vitest'
import { encodeNotificationCursor } from './notification-cursor'
import { notificationListQuerySchema } from './notifications-list.schema'

describe('notification list query', () => {
  it('defaults to a 20-item unread page', () => {
    expect(notificationListQuerySchema.parse({ section: 'unread' })).toEqual({
      section: 'unread',
      limit: 20,
    })
  })

  it('accepts a valid earlier cursor and coerces the maximum page size', () => {
    const cursor = encodeNotificationCursor({
      createdAt: new Date('2026-08-19T12:00:00.000Z'),
      id: 'notification-20',
    })

    expect(notificationListQuerySchema.parse({ section: 'earlier', limit: '50', cursor })).toEqual({
      section: 'earlier',
      limit: 50,
      cursor,
    })
  })

  it.each([
    {},
    { section: 'unknown' },
    { section: 'unread', limit: '51' },
    { section: 'unread', type: 'MESSAGE' },
    { section: 'unread', cursor: 'invalid' },
  ])('rejects invalid query input %#', (query) => {
    expect(notificationListQuerySchema.safeParse(query).success).toBe(false)
  })

  it('accepts a filtered unread mention page', () => {
    expect(
      notificationListQuerySchema.parse({ section: 'unread', type: 'MENTION', limit: '50' }),
    ).toEqual({ section: 'unread', type: 'MENTION', limit: 50 })
  })
})
