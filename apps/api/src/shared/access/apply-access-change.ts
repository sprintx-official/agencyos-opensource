import { logger } from '../lib/logger'
import { getIO } from '../socket'
import { closeCollaborationFor } from '../../modules/tasks/task-collaboration-server'
import { loadAccess } from './access-state'

/** Makes a role change take effect for people who are already signed in. */
export async function applyAccessChange(userIds: readonly string[]): Promise<void> {
  await loadAccess()
  for (const userId of userIds) {
    closeCollaborationFor(userId)
    try {
      const room = getIO().in(`user:${userId}`)
      room.emit('access:changed')
      room.disconnectSockets(true)
    } catch (err) {
      logger.warn({ err, userId }, 'access change: could not reset sockets')
    }
  }
}
