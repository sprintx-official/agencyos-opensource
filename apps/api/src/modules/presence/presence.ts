import type { Server, Socket } from 'socket.io'
import { logger } from '../../shared/lib/logger'

interface AuthSocket extends Socket {
  userId?: string
  platform?: 'web' | 'mobile'
}

export async function isUserOnline(io: Server, userId: string): Promise<boolean> {
  try {
    const sockets = await io.in(`user:${userId}`).fetchSockets()
    return sockets.length > 0
  } catch (err) {
    logger.warn({ err, userId }, 'presence check failed, assuming offline')
    return false
  }
}

export function getUserPresence(io: Server, userId: string): { web: boolean; mobile: boolean } {
  let web = false
  let mobile = false
  for (const [, socket] of io.sockets.sockets) {
    const s = socket as unknown as AuthSocket
    if (s.userId !== userId) continue
    if (s.platform === 'mobile') mobile = true
    else web = true
    if (web && mobile) break
  }
  return { web, mobile }
}

export function getOnlineUserIds(io: Server): Set<string> {
  const ids = new Set<string>()
  for (const [, socket] of io.sockets.sockets) {
    const userId = (socket as unknown as AuthSocket).userId
    if (userId) ids.add(userId)
  }
  return ids
}
