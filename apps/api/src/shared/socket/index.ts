import { Server as HttpServer } from 'http'
import { Server } from 'socket.io'
import { accessStateOf } from '../access/access-state'
import { maySendEvent } from '../access/socket-events'
import { verifyAccessToken } from '../lib/tokens'
import { prisma } from '../lib/prisma'
import { logger } from '../lib/logger'
import { registerBlockerLockHandlers } from './blocker-locks'
import { registerConversationMessageHandlers } from './conversation-message-handlers'
import { registerForwardHandlers } from './chat-forward-handlers'
import { registerGhaziHandlers } from './ghazi-handlers'
import type { AuthSocket } from './conversation-message-shared'
import { attachPresenceLifecycle } from './presence-broadcast'

let io: Server

export function initSocket(httpServer: HttpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.FRONTEND_URL,
      credentials: true,
    },
  })

  io.use(async (socket: AuthSocket, next) => {
    const token = socket.handshake.auth?.token
    if (!token) return next(new Error('Authentication required'))

    try {
      const payload = verifyAccessToken(token)
      const user = await prisma.user.findUnique({
        where: { id: payload.userId },
        select: { status: true, deletedAt: true },
      })
      if (!user || user.status !== 'ACTIVE' || user.deletedAt) {
        return next(new Error('Invalid token'))
      }
      socket.userId = payload.userId
      socket.userRole = accessStateOf(payload.userId)?.role ?? payload.role
      next()
    } catch {
      next(new Error('Invalid token'))
    }
  })

  io.on('connection', async (socket: AuthSocket) => {
    const userId = socket.userId!
    socket.platform = socket.handshake.auth?.platform === 'mobile' ? 'mobile' : 'web'

    logger.info({ userId, platform: socket.platform }, 'Socket connected')

    socket.join(`user:${userId}`)
    socket.use(([event, ...args], next) => {
      if (maySendEvent(userId, event)) return next()
      const ack = args.at(-1)
      if (typeof ack === 'function') ack({ ok: false, error: 'forbidden' })
    })

    attachPresenceLifecycle(io, socket)
    registerConversationMessageHandlers(io, socket)
    registerForwardHandlers(io, socket)
    registerGhaziHandlers(io, socket)
    registerBlockerLockHandlers(io, socket)

    socket.emit('blocker:locks:cleared')

    socket.on('disconnect', () => {
      logger.info({ userId }, 'Socket disconnected')
    })
  })

  return io
}

export function getIO(): Server {
  if (!io) throw new Error('Socket.io not initialized')
  return io
}
