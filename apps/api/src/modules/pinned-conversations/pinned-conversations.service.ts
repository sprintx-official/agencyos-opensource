import { prisma } from '../../shared/lib/prisma'
import { checkConversationAccess } from '../../shared/lib/conversation-access'

async function userCanPinConversation(
  userId: string,
  role: string,
  conversationId: string,
): Promise<boolean> {
  const access = await checkConversationAccess(userId, role, conversationId, 'read')
  return access.ok
}

export async function listPinned(userId: string): Promise<string[]> {
  const rows = await prisma.userPinnedConversation.findMany({
    where: { userId },
    select: { conversationId: true },
    orderBy: { pinnedAt: 'desc' },
  })
  return rows.map((r: { conversationId: string }) => r.conversationId)
}

export async function pin(userId: string, role: string, conversationId: string): Promise<boolean> {
  const allowed = await userCanPinConversation(userId, role, conversationId)
  if (!allowed) return false
  await prisma.userPinnedConversation.upsert({
    where: { userId_conversationId: { userId, conversationId } },
    update: {},
    create: { userId, conversationId },
  })
  return true
}

export async function unpin(userId: string, conversationId: string) {
  await prisma.userPinnedConversation.deleteMany({
    where: { userId, conversationId },
  })
}
