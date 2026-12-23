const COLLABORATOR_COLORS = [
  '#DC2626',
  '#EA580C',
  '#CA8A04',
  '#16A34A',
  '#0891B2',
  '#2563EB',
  '#7C3AED',
  '#DB2777',
] as const

export function documentCollaborationUrl(apiOrigin: string): string {
  const url = new URL(apiOrigin)
  const protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${protocol}//${url.host}/collaboration`
}

export function documentCollaborationDocumentName(docId: string): string {
  return `doc:${docId}`
}

export function documentCollaboratorColor(userId: string): string {
  let hash = 2_166_136_261
  for (const character of userId) {
    hash ^= character.charCodeAt(0)
    hash = Math.imul(hash, 16_777_619)
  }
  return COLLABORATOR_COLORS[(hash >>> 0) % COLLABORATOR_COLORS.length]
}
