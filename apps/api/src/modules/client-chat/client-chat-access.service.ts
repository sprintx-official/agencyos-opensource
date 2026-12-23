import { prisma } from '../../shared/lib/prisma'

export async function canClientMessageTeamMember(clientUserId: string, teamUserId: string) {
  const contact = await prisma.clientChatContact.findUnique({
    where: { clientUserId_teamUserId: { clientUserId, teamUserId } },
    select: { clientUserId: true },
  })
  return !!contact
}

export async function hasClientDirectConversationAccess(
  clientUserId: string,
  conversationId: string,
) {
  const conversation = await prisma.conversation.findFirst({
    where: {
      id: conversationId,
      type: 'DIRECT',
      deletedAt: null,
      members: { some: { userId: clientUserId } },
    },
    select: { members: { select: { userId: true } } },
  })
  const teamUserId = conversation?.members.find(
    (member: { userId: string }) => member.userId !== clientUserId,
  )?.userId
  return !!teamUserId && canClientMessageTeamMember(clientUserId, teamUserId)
}
