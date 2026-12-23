export interface NotificationCursor {
  createdAt: Date
  id: string
}

export function encodeNotificationCursor(cursor: NotificationCursor): string {
  return Buffer.from(JSON.stringify([cursor.createdAt.toISOString(), cursor.id])).toString(
    'base64url',
  )
}

export function decodeNotificationCursor(value: string): NotificationCursor | null {
  try {
    const decoded: unknown = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'))
    if (!Array.isArray(decoded) || decoded.length !== 2) return null
    const [createdAtValue, id] = decoded
    if (typeof createdAtValue !== 'string' || typeof id !== 'string' || id.length === 0) return null
    const createdAt = new Date(createdAtValue)
    if (Number.isNaN(createdAt.getTime())) return null
    return { createdAt, id }
  } catch {
    return null
  }
}
