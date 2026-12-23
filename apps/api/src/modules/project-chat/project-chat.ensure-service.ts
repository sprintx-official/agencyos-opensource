import { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'

export async function ensureProjectChatConversation(projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, name: true, accountId: true },
  })
  if (!project) {
    const err = new Error('project not found') as Error & { status?: number }
    err.status = 404
    throw err
  }

  const existing = await prisma.conversation.findFirst({
    where: { projectId, type: 'PROJECT_CHAT', deletedAt: null },
    select: { id: true },
  })
  if (existing) return existing

  // No DB unique index on (projectId, type='PROJECT_CHAT') — serialize create
  // attempts via a Postgres advisory lock keyed on the project id.
  const lockKey = `project-chat:${projectId}`
  try {
    return await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, lockKey)
      const again = await tx.conversation.findFirst({
        where: { projectId, type: 'PROJECT_CHAT', deletedAt: null },
        select: { id: true },
      })
      if (again) return again
      return tx.conversation.create({
        data: {
          type: 'PROJECT_CHAT',
          projectId,
          accountId: project.accountId,
          platform: 'INTERNAL',
          title: `${project.name} Chat`,
        },
        select: { id: true },
      })
    })
  } catch (err) {
    logger.error({ err, projectId }, 'ensureProjectChatConversation failed')
    throw err
  }
}
