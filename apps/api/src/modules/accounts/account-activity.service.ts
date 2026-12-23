import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'

export async function touchAccountActivity(
  accountId: string | null | undefined,
  at: Date = new Date(),
): Promise<void> {
  if (!accountId) return
  try {
    await prisma.account.updateMany({
      where: { id: accountId, lastActivityAt: { lt: at } },
      data: { lastActivityAt: at },
    })
  } catch (err) {
    logger.error({ err, accountId }, 'failed to touch account activity')
  }
}

export async function touchAccountActivityForProject(
  projectId: string | null | undefined,
  at: Date = new Date(),
): Promise<void> {
  if (!projectId) return
  try {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { accountId: true },
    })
    await touchAccountActivity(project?.accountId, at)
  } catch (err) {
    logger.error({ err, projectId }, 'failed to resolve project account for activity touch')
  }
}

export async function touchAccountActivityForConversation(
  conversation: { accountId?: string | null; projectId?: string | null },
  at: Date = new Date(),
): Promise<void> {
  if (conversation.accountId) return touchAccountActivity(conversation.accountId, at)
  return touchAccountActivityForProject(conversation.projectId, at)
}
