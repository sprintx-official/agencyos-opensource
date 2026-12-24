import { accessStateOf, mayUse } from '../../shared/access/access-state'
import { verifyAccessToken } from '../../shared/lib/tokens'
import { canWriteTask, findAccessibleTask } from './tasks.service'

export interface TaskCollaborationContext {
  taskId: string
  userId: string
  role: string
}

const taskDocumentPattern = /^task:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i

export function parseTaskCollaborationDocumentName(name: string): { taskId: string } {
  const match = taskDocumentPattern.exec(name)
  if (!match) throw new Error('Invalid document')
  return { taskId: match[1] }
}

export async function authenticateTaskCollaboration(input: {
  token: string
  documentName: string
  connectionConfig: { readOnly: boolean }
}): Promise<TaskCollaborationContext> {
  if (!input.token) throw new Error('Authentication required')

  let identity: { userId: string; role: string }
  try {
    identity = verifyAccessToken(input.token)
  } catch {
    throw new Error('Authentication failed')
  }

  const { taskId } = parseTaskCollaborationDocumentName(input.documentName)
  if (!mayUse(identity.userId, ['tasks'])) throw new Error('Task access denied')
  identity = { ...identity, role: accessStateOf(identity.userId)?.role ?? identity.role }
  const task = await findAccessibleTask(identity, taskId)
  if (!task) throw new Error('Task access denied')

  if (!mayUse(identity.userId, ['tasks'], true) || !(await canWriteTask(identity, task)))
    input.connectionConfig.readOnly = true

  return { taskId, userId: identity.userId, role: identity.role }
}
