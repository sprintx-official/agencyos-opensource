import type { z } from 'zod'
import { inviteUserSchema } from '@agencyos/validation'
import { prisma } from '../../shared/lib/prisma'
import { generateRandomToken } from '../../shared/lib/tokens'
import { sendInviteEmail } from '../../shared/lib/email'
import { logger } from '../../shared/lib/logger'
import { HttpError, badRequest, forbidden, notFound } from '../../shared/lib/http-error'
import { CUSTOM_ROLE_BASE } from '@agencyos/types'
import { requireAccessRole } from '../access-roles/access-roles.service'
import { getIO } from '../../shared/socket'
import type { UserActor } from './users.service'

type InviteInput = z.infer<typeof inviteUserSchema>

export async function inviteUser(actor: UserActor, body: InviteInput) {
  const { email, role } = body

  if (actor.role === 'HR' && role === 'OWNER') throw forbidden('HR cannot invite OWNER users')

  let accessRole: { id: string; name: string } | null = null
  if (body.role !== 'CLIENT' && body.accessRoleId) {
    // A custom role can reach modules HR cannot, so only owners hand them out.
    if (actor.role !== 'OWNER') throw forbidden('Only owners can invite with a custom role')
    accessRole = await requireAccessRole(body.accessRoleId)
  }

  if (body.role === 'CLIENT') {
    const account = await prisma.account.findUnique({ where: { id: body.accountId } })
    if (!account) throw notFound('Account not found')

    const projects = await prisma.project.findMany({
      where: { id: { in: body.projectIds }, accountId: body.accountId },
      select: { id: true },
    })
    if (projects.length !== new Set(body.projectIds).size) {
      throw badRequest('INVALID_INPUT', 'One or more projects do not belong to the chosen account')
    }
  }

  if (await prisma.user.findUnique({ where: { email } })) {
    throw badRequest('USER_EXISTS', 'A user with this email already exists')
  }

  const pendingInvite = await prisma.userInvite.findFirst({
    where: { email, status: 'PENDING', expiresAt: { gt: new Date() } },
  })
  if (pendingInvite) {
    throw badRequest('INVITE_EXISTS', 'A pending invite already exists for this email')
  }

  const { raw, hash } = generateRandomToken()
  const invite = await prisma.userInvite.create({
    data: {
      email,
      role: accessRole ? CUSTOM_ROLE_BASE : role,
      accessRoleId: accessRole?.id,
      tokenHash: hash,
      expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
      invitedById: actor.userId,
      accountId: body.role === 'CLIENT' ? body.accountId : null,
      projectIds: body.role === 'CLIENT' ? body.projectIds : undefined,
    },
  })

  try {
    await sendInviteEmail(email, raw, accessRole?.name ?? role)
  } catch (err) {
    logger.error({ err, email, inviteId: invite.id }, 'failed to send invite email')
    return `Invite created for ${email}, but email delivery failed.`
  }
  return `Invite sent to ${email}`
}

export async function getClientProjectIds(userId: string): Promise<string[]> {
  const rows = await prisma.projectMember.findMany({
    where: { userId, role: 'CLIENT' },
    select: { projectId: true },
  })
  return rows.map((r: { projectId: string }) => r.projectId)
}

export async function setClientProjects(actor: UserActor, id: string, projectIds: string[]) {
  const user = await prisma.user.findUnique({ where: { id } })
  if (!user || user.role !== 'CLIENT' || !user.accountId) throw notFound('Client user not found')

  const projects = await prisma.project.findMany({
    where: { id: { in: projectIds }, accountId: user.accountId },
    select: { id: true },
  })
  if (projects.length !== new Set(projectIds).size) {
    throw new HttpError(
      400,
      'INVALID_INPUT',
      'One or more projects do not belong to the client account',
    )
  }

  const previousIds = await getClientProjectIds(id)

  await prisma.$transaction([
    prisma.projectMember.deleteMany({ where: { userId: id, role: 'CLIENT' } }),
    prisma.projectMember.createMany({
      data: projectIds.map((projectId) => ({
        projectId,
        userId: id,
        role: 'CLIENT' as const,
        assignedById: actor.userId,
      })),
      skipDuplicates: true,
    }),
  ])

  const removed = previousIds.filter((pid) => !projectIds.includes(pid))
  if (removed.length === 0) return { staleSocket: false }

  try {
    const userSockets = await getIO().in(`user:${id}`).fetchSockets()
    await Promise.all(
      userSockets.map((s) =>
        Promise.all(removed.map((projectId) => s.leave(`project:${projectId}`))),
      ),
    )
    return { staleSocket: false }
  } catch (err) {
    logger.error({ err, userId: id }, 'force-leave project rooms failed — socket may be stale')
    return { staleSocket: true }
  }
}
