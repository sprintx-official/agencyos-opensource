import { accessStateOf, mayUse } from '../../shared/access/access-state'
import { verifyAccessToken } from '../../shared/lib/tokens'
import { loadClientProjectIds } from '../../shared/middleware/client-gate'
import { canAccessDoc, type Permission } from './docs.access.service'

export interface DocumentCollaborationContext {
  docId: string
  userId: string
  role: string
  permission: Permission
}

const documentNamePattern = /^doc:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i

export function parseDocumentCollaborationDocumentName(name: string): { docId: string } {
  const match = documentNamePattern.exec(name)
  if (!match) throw new Error('Invalid document')
  return { docId: match[1] }
}

export async function authenticateDocumentCollaboration(input: {
  token: string
  documentName: string
  connectionConfig: { readOnly: boolean }
}): Promise<DocumentCollaborationContext> {
  if (!input.token) throw new Error('Authentication required')

  let identity: { userId: string; role: string }
  try {
    identity = verifyAccessToken(input.token)
  } catch {
    throw new Error('Authentication failed')
  }

  const { docId } = parseDocumentCollaborationDocumentName(input.documentName)
  if (!mayUse(identity.userId, ['docs'])) throw new Error('Document access denied')
  identity = { ...identity, role: accessStateOf(identity.userId)?.role ?? identity.role }
  const clientProjectIds =
    identity.role === 'CLIENT' ? await loadClientProjectIds(identity.userId) : undefined
  const access = await canAccessDoc(identity.userId, docId, identity.role, clientProjectIds)
  if (!access.allowed) throw new Error('Document access denied')
  if (access.permission === 'VIEW' || !mayUse(identity.userId, ['docs'], true))
    input.connectionConfig.readOnly = true

  return {
    docId,
    userId: identity.userId,
    role: identity.role,
    permission: access.permission,
  }
}
