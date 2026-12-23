interface VersionHistoryCursor {
  createdAt: Date
  id: string
}

export function encodeVersionHistoryCursor(cursor: VersionHistoryCursor): string {
  return Buffer.from(JSON.stringify([cursor.createdAt.toISOString(), cursor.id])).toString(
    'base64url',
  )
}

export function decodeVersionHistoryCursor(value: string): VersionHistoryCursor {
  try {
    const decoded: unknown = JSON.parse(Buffer.from(value, 'base64url').toString('utf8'))
    if (!Array.isArray(decoded) || decoded.length !== 2) throw new Error()
    const [createdAtValue, id] = decoded
    if (typeof createdAtValue !== 'string' || typeof id !== 'string' || id.length === 0) {
      throw new Error()
    }
    const createdAt = new Date(createdAtValue)
    if (Number.isNaN(createdAt.getTime())) throw new Error()
    return { createdAt, id }
  } catch {
    throw new Error('Invalid version history cursor')
  }
}
