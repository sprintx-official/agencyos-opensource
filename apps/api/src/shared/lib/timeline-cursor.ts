export interface TimelineCursor {
  occurredAt: string
  kind: 'comment' | 'history'
  id: string
}

export function encodeTimelineCursor(cursor: TimelineCursor): string {
  return Buffer.from(JSON.stringify(cursor)).toString('base64url')
}

export function decodeTimelineCursor(value: string): TimelineCursor {
  try {
    const parsed = JSON.parse(Buffer.from(value, 'base64url').toString('utf8')) as unknown
    if (!isTimelineCursor(parsed)) throw new Error('invalid')
    return parsed
  } catch {
    throw new Error('Invalid timeline cursor')
  }
}

function isTimelineCursor(value: unknown): value is TimelineCursor {
  if (!value || typeof value !== 'object') return false
  const cursor = value as Partial<TimelineCursor>
  return (
    typeof cursor.occurredAt === 'string' &&
    !Number.isNaN(new Date(cursor.occurredAt).getTime()) &&
    (cursor.kind === 'comment' || cursor.kind === 'history') &&
    typeof cursor.id === 'string' &&
    cursor.id.length > 0
  )
}
