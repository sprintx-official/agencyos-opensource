import type { Server, Socket } from 'socket.io'
import { getOnlineUserIds } from '../../modules/presence/presence'
import { logger } from '../lib/logger'

interface AuthSocket extends Socket {
  userId?: string
  userRole?: string
}

const TEAM_ROOM = 'room:team'

function broadcastPresenceUpdate(io: Server) {
  const userIds = Array.from(getOnlineUserIds(io))
  io.to(TEAM_ROOM).emit('presence:update', { userIds })
}

export function attachPresenceLifecycle(io: Server, socket: AuthSocket) {
  if (!socket.userId || socket.userRole === 'CLIENT') return
  socket.join(TEAM_ROOM)
  setImmediate(() => {
    try {
      broadcastPresenceUpdate(io)
    } catch (err) {
      logger.error(err, 'presence broadcast failed on connect')
    }
  })
  socket.on('disconnect', () => {
    setImmediate(() => {
      try {
        broadcastPresenceUpdate(io)
      } catch (err) {
        logger.error(err, 'presence broadcast failed on disconnect')
      }
    })
  })
}
