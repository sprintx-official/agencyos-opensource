import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { getUnreadConversationIds } from '../import/import.conversations-list-service'

export async function accountIdsWithUnread(
  accountIds: string[],
  userId: string,
): Promise<Set<string>> {
  const withUnread = new Set<string>()
  if (accountIds.length === 0) return withUnread

  try {
    const unreadConversationIds = await getUnreadConversationIds(userId)
    if (unreadConversationIds.length === 0) return withUnread

    const conversations = await prisma.conversation.findMany({
      where: {
        id: { in: unreadConversationIds },
        OR: [{ accountId: { in: accountIds } }, { project: { accountId: { in: accountIds } } }],
      },
      select: { accountId: true, project: { select: { accountId: true } } },
    })

    for (const conversation of conversations) {
      const accountId = conversation.accountId ?? conversation.project?.accountId
      if (accountId) withUnread.add(accountId)
    }
  } catch (err) {
    logger.error({ err, userId }, 'account unread lookup failed; treating as none unread')
  }

  return withUnread
}
