import { prisma } from '../../shared/lib/prisma'

export async function findProjectChatConversationId(projectId: string): Promise<string | null> {
  const conversation = await prisma.conversation.findFirst({
    where: { projectId, type: 'PROJECT_CHAT', deletedAt: null },
    select: { id: true },
  })
  return conversation?.id ?? null
}

export async function getProjectUploadScope(projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { accountId: true },
  })
  return { projectId, accountId: (project?.accountId ?? null) as string | null }
}
