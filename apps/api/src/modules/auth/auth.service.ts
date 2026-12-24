import bcrypt from 'bcrypt'
import crypto from 'node:crypto'
import { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  generateRandomToken,
  hashToken,
} from '../../shared/lib/tokens'
import { isSessionEnded } from './auth.sessions'
import { sendPasswordResetEmail } from '../../shared/lib/email'
import { signAvatarUrl } from '../../shared/lib/avatar'
import { logger } from '../../shared/lib/logger'
import { loadAccess, toModuleAccess } from '../../shared/access/access-state'
import { HttpError, badRequest, unauthorized } from '../../shared/lib/http-error'

const BCRYPT_ROUNDS = 12
// Compared against for unknown emails so login timing doesn't reveal which accounts exist.
const TIMING_DUMMY_HASH = bcrypt.hashSync(crypto.randomUUID(), BCRYPT_ROUNDS)

const sha256 = (value: string) => crypto.createHash('sha256').update(value).digest('hex')

function issueTokens(user: { id: string; role: string }) {
  const payload = { userId: user.id, role: user.role }
  return { accessToken: generateAccessToken(payload), refreshToken: generateRefreshToken(payload) }
}

export async function login(email: string, password: string) {
  const user = await prisma.user.findUnique({ where: { email }, include: withAccessRole })
  const valid = await bcrypt.compare(password, user?.passwordHash ?? TIMING_DUMMY_HASH)
  if (!user || user.status === 'INACTIVE' || user.deletedAt || !valid) {
    throw unauthorized('INVALID_CREDENTIALS', 'Invalid credentials')
  }
  return { ...issueTokens(user), user: await toAuthUser(user) }
}

const withAccessRole = {
  accessRole: { select: { id: true, name: true, modules: true } },
} satisfies Prisma.UserInclude

async function toAuthUser(user: Prisma.UserGetPayload<{ include: typeof withAccessRole }>) {
  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
    accessRole: user.accessRole
      ? { ...user.accessRole, modules: toModuleAccess(user.accessRole.modules) }
      : null,
    avatarUrl: await signAvatarUrl(user.avatarUrl),
    hideFinance: user.hideFinance,
    accountId: user.accountId ?? null,
  }
}

export async function currentUser(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, include: withAccessRole })
  if (!user || user.status === 'INACTIVE' || user.deletedAt) {
    throw unauthorized('UNAUTHORIZED', 'Invalid user')
  }
  return toAuthUser(user)
}

export async function refreshSession(token: string) {
  let payload: ReturnType<typeof verifyRefreshToken>
  try {
    payload = verifyRefreshToken(token)
  } catch (err) {
    logger.warn({ err }, 'Refresh token verification failed')
    throw unauthorized('UNAUTHORIZED', 'Invalid refresh token')
  }

  const tokenHash = sha256(token)
  const revoked = await prisma.revokedRefreshToken.findUnique({ where: { tokenHash } })
  const issuedAtMs = payload.issuedAtMs ?? (payload.iat ?? 0) * 1000
  if (revoked || (await isSessionEnded(payload.userId, issuedAtMs, token))) {
    throw unauthorized('REFRESH_TOKEN_REVOKED', 'Token revoked')
  }

  prisma.revokedRefreshToken
    .deleteMany({ where: { expiresAt: { lt: new Date() } } })
    .catch((err: unknown) => logger.warn({ err }, 'revoked refresh token cleanup failed'))

  const user = await prisma.user.findUnique({ where: { id: payload.userId } })
  if (!user || user.status === 'INACTIVE') throw unauthorized('UNAUTHORIZED', 'Invalid user')

  const tokens = issueTokens(user)

  try {
    await prisma.revokedRefreshToken.create({
      data: { tokenHash, userId: payload.userId, expiresAt: new Date(payload.exp * 1000) },
    })
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw unauthorized('REFRESH_TOKEN_REVOKED', 'Token revoked')
    }
    throw err
  }
  return tokens
}

export async function logout(token: string | undefined, userId: string, endpoint: string | null) {
  if (token) {
    try {
      const decoded = verifyRefreshToken(token)
      await prisma.revokedRefreshToken.create({
        data: {
          tokenHash: sha256(token),
          userId: decoded.userId,
          expiresAt: new Date(decoded.exp * 1000),
        },
      })
    } catch {
      // Token already invalid or revoked — clearing the cookie is sufficient
    }
  }
  if (endpoint) {
    await prisma.pushSubscription
      .deleteMany({ where: { userId, endpoint } })
      .catch((err: unknown) =>
        logger.error({ err, userId }, 'logout: pushSubscription delete failed'),
      )
  }
}

export async function requestPasswordReset(email: string) {
  const user = await prisma.user.findUnique({ where: { email } })
  if (!user?.passwordHash) return

  await prisma.passwordResetToken.updateMany({
    where: { userId: user.id, usedAt: null },
    data: { usedAt: new Date() },
  })

  const { raw, hash } = generateRandomToken()
  await prisma.passwordResetToken.create({
    data: { userId: user.id, tokenHash: hash, expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
  })

  await sendPasswordResetEmail(email, raw)
}

export async function resetPassword(token: string, newPassword: string) {
  const resetToken = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(token) },
  })
  if (!resetToken || resetToken.usedAt || resetToken.expiresAt < new Date()) {
    throw badRequest(
      'INVALID_TOKEN',
      'This reset link has expired or is invalid. Please request a new one.',
    )
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS)
  await prisma.$transaction([
    prisma.user.update({ where: { id: resetToken.userId }, data: { passwordHash } }),
    prisma.passwordResetToken.update({
      where: { id: resetToken.id },
      data: { usedAt: new Date() },
    }),
  ])
}

interface SetupPasswordInput {
  inviteToken: string
  password: string
  firstName: string
  lastName: string
}

export async function setupPassword(input: SetupPasswordInput) {
  const invite = await prisma.userInvite.findUnique({
    where: { tokenHash: hashToken(input.inviteToken) },
  })
  if (!invite || invite.status !== 'PENDING' || invite.expiresAt < new Date()) {
    throw badRequest('INVALID_TOKEN', 'This invite link has expired or is invalid.')
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS)
  const projectIds: string[] = Array.isArray(invite.projectIds)
    ? (invite.projectIds as string[])
    : []
  const isClientInvite = invite.role === 'CLIENT'

  if (isClientInvite) {
    if (!invite.accountId || projectIds.length === 0) {
      logger.error(
        { inviteId: invite.id, accountId: invite.accountId, projectIds: invite.projectIds },
        'setup-password: malformed CLIENT invite',
      )
      throw new HttpError(
        500,
        'INVITE_CORRUPT',
        'This invite is corrupted. Please request a new one.',
      )
    }
    const validProjects = await prisma.project.findMany({
      where: { id: { in: projectIds }, accountId: invite.accountId },
      select: { id: true },
    })
    if (validProjects.length !== new Set(projectIds).size) {
      logger.error(
        { inviteId: invite.id, projectIds, found: validProjects.length },
        'setup-password: CLIENT invite references missing or wrong-account projects',
      )
      throw new HttpError(
        500,
        'INVITE_CORRUPT',
        'One or more shared projects are no longer available. Please request a new invite.',
      )
    }
  }

  await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const user = await tx.user.create({
      data: {
        email: invite.email,
        passwordHash,
        firstName: input.firstName,
        lastName: input.lastName,
        role: invite.role,
        accessRoleId: invite.accessRoleId,
        status: 'ACTIVE',
        accountId: isClientInvite ? invite.accountId : null,
        hideFinance: isClientInvite,
      },
    })

    if (isClientInvite) {
      await tx.projectMember.createMany({
        data: projectIds.map((projectId) => ({
          projectId,
          userId: user.id,
          role: 'CLIENT' as const,
          assignedById: invite.invitedById,
        })),
        skipDuplicates: true,
      })
    }

    await tx.userInvite.update({ where: { id: invite.id }, data: { status: 'ACCEPTED' } })
  })
  // The new account must be gated from its first request.
  if (invite.accessRoleId) await loadAccess()
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (!user || !user.passwordHash) throw badRequest('INVALID', 'User not found')

  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw badRequest('INVALID_PASSWORD', 'Current password is incorrect')
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(newPassword, BCRYPT_ROUNDS) },
  })
}
