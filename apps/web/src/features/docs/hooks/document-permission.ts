import type { DocInfo } from '@agencyos/types'

interface DocumentUser {
  id: string
  role: string
}

export function canEditDocument(doc: DocInfo | undefined, user: DocumentUser | null): boolean {
  if (!doc || !user) return false
  if (doc.accessPermission) return doc.accessPermission !== 'VIEW'
  return (
    doc.createdById === user.id ||
    (doc.shares ?? []).some((share) => share.userId === user.id && share.permission === 'EDIT') ||
    user.role === 'OWNER'
  )
}
