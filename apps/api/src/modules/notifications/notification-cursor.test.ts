import { describe, expect, it } from 'vitest'
import { decodeNotificationCursor, encodeNotificationCursor } from './notification-cursor'

describe('notification cursor', () => {
  it('round-trips the stable page boundary', () => {
    const encoded = encodeNotificationCursor({
      createdAt: new Date('2026-08-19T12:00:00.000Z'),
      id: 'notification-20',
    })

    expect(decodeNotificationCursor(encoded)).toEqual({
      createdAt: new Date('2026-08-19T12:00:00.000Z'),
      id: 'notification-20',
    })
  })

  it.each(['invalid', '', Buffer.from('["not-a-date","id"]').toString('base64url')])(
    'rejects malformed cursor %j',
    (value) => {
      expect(decodeNotificationCursor(value)).toBeNull()
    },
  )
})
