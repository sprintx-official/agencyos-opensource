import type { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { generateRefreshToken, hashToken, verifyRefreshToken } from '../../shared/lib/tokens'
import { revokeOAuthTokensForUser } from '../mcp-oauth/oauth.tokens'

// A marker row in the revoked-token table ends every refresh token issued up to that moment.
const marker = (userId: string, kept = '') => `sessions:${userId}:${kept}`

interface SignInEmailChange {
  userId: string
  oldEmail: string
  newEmail: string
  isSelf: boolean
  // The caller's own refresh token, which stays valid when they change their own email.
  currentRefreshToken?: string
}

export async function retireSignInEmail(tx: Prisma.TransactionClient, change: SignInEmailChange) {
  const { userId, oldEmail, newEmail, isSelf, currentRefreshToken } = change
  await tx.passwordResetToken.updateMany({
    where: { userId, usedAt: null },
    data: { usedAt: new Date() },
  })
  await tx.userInvite.updateMany({
    where: { email: { in: [oldEmail, newEmail] }, status: 'PENDING' },
    data: { status: 'REVOKED' },
  })

  const kept = isSelf && currentRefreshToken ? hashToken(currentRefreshToken) : ''
  // Expires together with the longest-lived token it has to reject.
  const { exp } = verifyRefreshToken(generateRefreshToken({ userId, role: '' }))
  const data = { userId, revokedAt: new Date(), expiresAt: new Date(exp * 1000) }
  await tx.revokedRefreshToken.upsert({
    where: { tokenHash: marker(userId, kept) },
    create: { tokenHash: marker(userId, kept), ...data },
    update: data,
  })
  if (!isSelf) await tx.pushSubscription.deleteMany({ where: { userId } })
}

export async function endLiveSessions(userId: string, isSelf: boolean) {
  await revokeOAuthTokensForUser(userId)
  if (isSelf) return
  const { closeCollaborationFor } = await import('../tasks/task-collaboration-server')
  closeCollaborationFor(userId)
  const { getIO } = await import('../../shared/socket')
  getIO().in(`user:${userId}`).disconnectSockets(true)
}

export async function isSessionEnded(userId: string, issuedAtMs: number, refreshToken: string) {
  const ended = await prisma.revokedRefreshToken.findFirst({
    where: {
      userId,
      tokenHash: { startsWith: marker(userId), not: marker(userId, hashToken(refreshToken)) },
      revokedAt: { gte: new Date(issuedAtMs) },
    },
    select: { id: true },
  })
  return ended !== null
}
