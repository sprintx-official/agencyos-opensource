import type { ContextNudgeKind, ContextNudgeMetadata } from '@agencyos/types'
import type { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { signAllAvatars } from '../../shared/lib/avatar'
import { USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'
import { bumpUpdatedSeq, nextSeq } from '../chat-sync/seq'
import { toSeqNumber } from '../../shared/socket/conversation-message-create'
import { ensureProjectChatConversation } from './project-chat.ensure-service'

const DEBOUNCE_WINDOW_MS = 60 * 1000

interface PostContextNudgeInput {
  projectId: string
  contextKind: ContextNudgeKind
  actorId: string
}

export function nudgeIfProject(
  projectId: string | null | undefined,
  contextKind: ContextNudgeKind,
  actorId: string,
): void {
  if (projectId) void postContextNudge({ projectId, contextKind, actorId })
}

// Client chats are account-level, so an account-level import fans the nudge out
// to every (non-cancelled) project chat under that account.
export async function nudgeAccountProjects(
  accountId: string,
  contextKind: ContextNudgeKind,
  actorId: string,
): Promise<void> {
  try {
    const projects = await prisma.project.findMany({
      where: { accountId, deletedAt: null, status: { not: 'CANCELLED' } },
      select: { id: true },
    })
    for (const project of projects) {
      await postContextNudge({ projectId: project.id, contextKind, actorId })
    }
  } catch (err) {
    logger.error({ err, accountId }, 'nudgeAccountProjects failed')
  }
}

async function postContextNudge(input: PostContextNudgeInput): Promise<void> {
  try {
    // Get-or-create: a project's team chat is created lazily, so it may not exist
    // yet when context is added. Ensure it so the nudge always has somewhere to land.
    const ensured = await ensureProjectChatConversation(input.projectId).catch((err) => {
      logger.warn(
        { err, projectId: input.projectId },
        'context nudge: could not ensure project chat',
      )
      return null
    })
    if (!ensured) return

    const conversation = await prisma.conversation.findFirst({
      where: { projectId: input.projectId, type: 'PROJECT_CHAT', deletedAt: null },
      select: { id: true, accountId: true },
    })
    if (!conversation) return

    const windowStart = new Date(Date.now() - DEBOUNCE_WINDOW_MS)
    const recent = await prisma.message.findFirst({
      where: {
        conversationId: conversation.id,
        messageType: 'SYSTEM',
        deletedAt: null,
        sentAt: { gte: windowStart },
      },
      orderBy: { sentAt: 'desc' },
    })

    if (recent && (recent.metadata as Partial<ContextNudgeMetadata>)?.kind === 'context_nudge') {
      const existing = recent.metadata as ContextNudgeMetadata
      const merged: ContextNudgeMetadata = {
        ...existing,
        counts: {
          ...existing.counts,
          [input.contextKind]: (existing.counts[input.contextKind] ?? 0) + 1,
        },
      }
      const updated = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        const row = await tx.message.update({
          where: { id: recent.id },
          data: { metadata: merged as unknown as object },
          include: { sender: { select: USER_PUBLIC_SELECT } },
        })
        return { ...row, updatedSeq: await bumpUpdatedSeq(tx, conversation.id, recent.id) }
      })
      await emitMessage(input.projectId, updated, 'chat:message:updated')
      return
    }

    const metadata: ContextNudgeMetadata = {
      kind: 'context_nudge',
      counts: { [input.contextKind]: 1 },
      actorId: input.actorId,
    }

    const created = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const seq = await nextSeq(tx, conversation.id)
      return tx.message.create({
        data: {
          conversationId: conversation.id,
          accountId: conversation.accountId,
          senderType: 'TEAM_MEMBER',
          senderId: input.actorId,
          content: '',
          platform: 'PROJECT_CHAT',
          messageType: 'SYSTEM',
          sentAt: new Date(),
          projectId: input.projectId,
          metadata: metadata as unknown as object,
          serverSeq: seq,
          updatedSeq: seq,
        },
        include: { sender: { select: USER_PUBLIC_SELECT } },
      })
    })
    await emitMessage(input.projectId, created, 'chat:message')
    logger.info(
      { projectId: input.projectId, contextKind: input.contextKind },
      'context nudge posted',
    )
  } catch (err) {
    logger.error({ err, input }, 'postContextNudge failed')
  }
}

async function emitMessage(
  projectId: string,
  message: { serverSeq: bigint | null; updatedSeq: bigint | null },
  event: 'chat:message' | 'chat:message:updated',
): Promise<void> {
  const signed = (await signAllAvatars(message)) as Record<string, unknown>
  const payload = {
    ...signed,
    serverSeq: toSeqNumber(message.serverSeq),
    updatedSeq: toSeqNumber(message.updatedSeq),
  }
  try {
    const { getIO } = await import('../../shared/socket')
    getIO().to(`project:${projectId}`).emit(event, payload)
  } catch (emitErr) {
    logger.warn({ err: emitErr, projectId }, 'context nudge emit failed')
  }
}
