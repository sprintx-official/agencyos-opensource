export interface CursorPayload {
  createdAt: string // ISO
  id: string
  isPinned?: boolean
}

function encodeCursor(p: CursorPayload): string {
  return Buffer.from(JSON.stringify(p), 'utf8').toString('base64url')
}

export function decodeCursor(s: string): CursorPayload | null {
  try {
    const decoded = Buffer.from(s, 'base64url').toString('utf8')
    const parsed = JSON.parse(decoded) as Partial<CursorPayload>
    if (typeof parsed.createdAt !== 'string' || typeof parsed.id !== 'string') return null
    const payload: CursorPayload = { createdAt: parsed.createdAt, id: parsed.id }
    if (typeof parsed.isPinned === 'boolean') payload.isPinned = parsed.isPinned
    return payload
  } catch {
    return null
  }
}

export function keysetWhere(field: string, cursor: CursorPayload): Record<string, unknown> {
  const value = new Date(cursor.createdAt)
  return {
    OR: [{ [field]: { lt: value } }, { AND: [{ [field]: value }, { id: { lt: cursor.id } }] }],
  }
}

export interface PageResult<T> {
  items: T[]
  hasMore: boolean
  nextCursor: string | null
}

// Pass totalCount when rows were fetched with take: limit (count-based hasMore).
// Omit it when rows were over-fetched with take: limit + 1 (trims the extra row).
export function paginateRows<T>(
  rows: T[],
  limit: number,
  cursorOf: (row: T) => CursorPayload,
  totalCount?: number,
): PageResult<T> {
  let items: T[]
  let hasMore: boolean
  if (totalCount === undefined) {
    hasMore = rows.length > limit
    items = hasMore ? rows.slice(0, limit) : rows
  } else {
    items = rows
    hasMore = rows.length === limit && totalCount > rows.length
  }
  const nextCursor =
    hasMore && items.length > 0 ? encodeCursor(cursorOf(items[items.length - 1])) : null
  return { items, hasMore, nextCursor }
}
