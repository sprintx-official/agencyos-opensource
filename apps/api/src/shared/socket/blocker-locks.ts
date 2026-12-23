import { Server, Socket } from 'socket.io'
import { logger } from '../lib/logger'

interface AuthSocket extends Socket {
  userId?: string
  userRole?: string
}

interface BlockerLock {
  userId: string
  socketId: string
  userName: string
  // Single timer: idle-5min while connected, grace-30s while disconnected.
  expiresTimer: ReturnType<typeof setTimeout>
}

const blockerLocks = new Map<string, BlockerLock>()
const LOCK_TIMEOUT = 5 * 60 * 1000
const GRACE_TIMEOUT = 30 * 1000

function releaseLockById(io: Server, blockerId: string) {
  const lock = blockerLocks.get(blockerId)
  if (!lock) return
  clearTimeout(lock.expiresTimer)
  blockerLocks.delete(blockerId)
  io.to(`blocker:${blockerId}`).emit('blocker:unlocked', { blockerId })
  logger.debug({ blockerId }, 'Blocker lock released')
}

function acquireBlockerLock(
  io: Server,
  socket: AuthSocket,
  blockerId: string,
  userName: string,
): { ok: boolean; lockedBy?: string } {
  const existing = blockerLocks.get(blockerId)
  if (existing && existing.userId !== socket.userId) {
    return { ok: false, lockedBy: existing.userName }
  }

  if (existing?.expiresTimer) clearTimeout(existing.expiresTimer)

  const timer = setTimeout(() => releaseLockById(io, blockerId), LOCK_TIMEOUT)
  blockerLocks.set(blockerId, {
    userId: socket.userId!,
    socketId: socket.id,
    userName,
    expiresTimer: timer,
  })
  socket.join(`blocker:${blockerId}`)
  if (!existing) {
    socket.to(`blocker:${blockerId}`).emit('blocker:locked', { blockerId, lockedBy: userName })
  }

  logger.debug({ blockerId, userName }, 'Blocker lock acquired')
  return { ok: true }
}

function releaseBlockerLock(io: Server, socket: AuthSocket, blockerId: string) {
  const lock = blockerLocks.get(blockerId)
  if (!lock || lock.userId !== socket.userId) return
  releaseLockById(io, blockerId)
  socket.leave(`blocker:${blockerId}`)
}

function scheduleGraceReleaseForSocket(io: Server, socketId: string) {
  for (const [blockerId, lock] of blockerLocks.entries()) {
    if (lock.socketId === socketId) {
      clearTimeout(lock.expiresTimer)
      lock.expiresTimer = setTimeout(() => releaseLockById(io, blockerId), GRACE_TIMEOUT)
    }
  }
}

export function registerBlockerLockHandlers(io: Server, socket: AuthSocket) {
  if (socket.userRole === 'CLIENT') return

  socket.on(
    'blocker:lock:acquire',
    (
      { blockerId, userName }: { blockerId: string; userName: string },
      callback?: (res: { ok: boolean; lockedBy?: string }) => void,
    ) => {
      const result = acquireBlockerLock(io, socket, blockerId, userName)
      callback?.(result)
    },
  )

  socket.on('blocker:lock:release', ({ blockerId }: { blockerId: string }) => {
    releaseBlockerLock(io, socket, blockerId)
  })

  socket.on('blocker:lock:heartbeat', ({ blockerId }: { blockerId: string }) => {
    const lock = blockerLocks.get(blockerId)
    if (lock && lock.userId === socket.userId) {
      clearTimeout(lock.expiresTimer)
      lock.expiresTimer = setTimeout(() => releaseLockById(io, blockerId), LOCK_TIMEOUT)
    }
  })

  socket.on(
    'blocker:lock:check',
    (
      { blockerId }: { blockerId: string },
      callback?: (res: { locked: boolean; lockedBy?: string }) => void,
    ) => {
      const lock = blockerLocks.get(blockerId)
      if (lock && lock.userId !== socket.userId) {
        socket.join(`blocker:${blockerId}`)
        callback?.({ locked: true, lockedBy: lock.userName })
      } else {
        callback?.({ locked: false })
      }
    },
  )

  socket.on('disconnect', () => {
    scheduleGraceReleaseForSocket(io, socket.id)
  })
}
