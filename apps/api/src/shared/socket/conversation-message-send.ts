import type { Server } from 'socket.io'
import { Prisma } from '@prisma/client'
import { prisma, prismaHard } from '../lib/prisma'
import { bumpUpdatedSeq, nextSeq } from '../../modules/chat-sync/seq'
import { logger } from '../lib/logger'
import { extractUrls, fetchLinkPreview } from '../lib/link-preview'
import { signAllAvatars } from '../lib/avatar'
import { checkConversationAccess } from '../lib/conversation-access'
import {
  dispatchForMessage,
  dispatchForThreadReply,
  dispatchForMentions,
  buildSharedRolesForConversation,
} from './conversation-notifications'
import { validateRefsForConversation, hydrateRefsForReader } from './conversation-references'
import { touchAccountActivityForConversation } from '../../modules/accounts/account-activity.service'
import {
  normalizeMentions,
  resolveMentionRecipients,
  type MentionPayload,
} from './conversation-mentions'
import { broadcastConversationUpdated } from './conversation-broadcast'
import { MESSAGE_INCLUDE, room } from './conversation-message-shared'
import {
  createMessageInTx,
  emitMessageWithRefs,
  isQuotableMessage,
  messageDelivery,
  resolveDedupCallback,
  signMessageWithSeq,
} from './conversation-message-create'
import { GHAZI_USER_ID } from '../../modules/project-assistant/ghazi.constants'
import { maybeTriggerGhazi } from '../../modules/project-assistant/ghazi.trigger'
import { withLatestThreadReply } from '../lib/message-thread-preview'

function findByClientMessageId(conversationId: string, clientMessageId: string) {
  return prismaHard.message.findUnique({
    where: { conversationId_clientMessageId: { conversationId, clientMessageId } },
    include: MESSAGE_INCLUDE,
  })
}

async function bumpThreadParent(io: Server, conversationId: string, parentId: string) {
  try {
    const parent = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const seq = await nextSeq(tx, conversationId)
      return tx.message.update({
        where: { id: parentId },
        data: {
          threadReplyCount: { increment: 1 },
          lastThreadReplyAt: new Date(),
          updatedSeq: seq,
        },
        include: MESSAGE_INCLUDE,
      })
    })
    io.to(room(conversationId)).emit('chat:message:updated', await signMessageWithSeq(parent))
  } catch (err) {
    logger.error({ err }, 'thread parent update failed')
  }
}

export interface MessageSender {
  userId: string
  role: string
}

export interface ChatSendPayload {
  conversationId: string
  content: string
  parentMessageId?: string
  alsoSendToMain?: boolean
  quotedMessageId?: string
  mentions?: MentionPayload
  fileAttachments?: { fileId: string; fileName: string; fileSize: number; mimeType: string }[]
  references?: unknown
  clientMessageId?: string
}

export interface ChatSendResult {
  ok: boolean
  message?: unknown
  error?: string
}

export async function sendConversationMessage(
  io: Server,
  sender: MessageSender,
  data: ChatSendPayload,
  ack?: (res: ChatSendResult) => void,
): Promise<void> {
  const { userId, role } = sender
  try {
    const access = await checkConversationAccess(userId, role, data.conversationId, 'write')
    if (!access.ok) {
      ack?.({ ok: false, error: access.reason })
      return
    }
    const conversation = access.conversation

    if (data.clientMessageId) {
      const existing = await findByClientMessageId(conversation.id, data.clientMessageId)
      if (existing) {
        await resolveDedupCallback(existing, userId, role, ack)
        return
      }
    }

    if (data.parentMessageId) {
      const parent = await prisma.message.findUnique({
        where: { id: data.parentMessageId },
        select: { conversationId: true },
      })
      if (!parent || parent.conversationId !== conversation.id) {
        ack?.({ ok: false, error: 'parent-not-found' })
        return
      }
    }

    if (
      data.quotedMessageId &&
      !(await isQuotableMessage(prisma, conversation.id, data.quotedMessageId))
    ) {
      ack?.({ ok: false, error: 'quoted-not-found' })
      return
    }

    const refsResult = await validateRefsForConversation(
      userId,
      role,
      conversation,
      data.references,
    )
    if (!refsResult.ok) {
      ack?.({ ok: false, error: `bad-references:${refsResult.deniedId ?? 'denied'}` })
      return
    }

    const mentionsNorm = normalizeMentions(data.mentions)
    const metadata: Record<string, unknown> = {}
    if (data.fileAttachments?.length) metadata.files = data.fileAttachments
    if (mentionsNorm.userIds.length || mentionsNorm.everyone || mentionsNorm.here) {
      metadata.mentions = mentionsNorm
    }
    if (refsResult.refs.length > 0) {
      metadata.references = refsResult.refs
    }

    let created
    try {
      created = await createMessageInTx(prisma, {
        conversationId: conversation.id,
        senderType: 'TEAM_MEMBER',
        senderId: userId,
        content: data.content,
        platform: conversation.type === 'DIRECT' ? 'DIRECT' : 'INTERNAL',
        messageType: data.fileAttachments?.length ? 'FILE' : 'TEXT',
        sentAt: new Date(),
        metadata: metadata as Prisma.InputJsonValue,
        projectId: conversation.projectId,
        accountId: conversation.accountId,
        parentMessageId: data.parentMessageId,
        alsoSendToMain: data.alsoSendToMain,
        quotedMessageId: data.quotedMessageId,
        clientMessageId: data.clientMessageId,
      })
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002' &&
        data.clientMessageId
      ) {
        const existing = await findByClientMessageId(conversation.id, data.clientMessageId)
        if (existing) {
          await resolveDedupCallback(existing, userId, role, ack)
          return
        }
      }
      throw e
    }

    if (created.deduped) {
      await resolveDedupCallback(created.message, userId, role, ack)
      return
    }

    const message = await signAllAvatars(withLatestThreadReply(created.message))
    const serverSeq = created.message.serverSeq == null ? null : Number(created.message.serverSeq)
    const updatedSeq =
      created.message.updatedSeq == null ? null : Number(created.message.updatedSeq)

    if (data.fileAttachments?.length) {
      await prisma.attachment.updateMany({
        where: {
          id: { in: data.fileAttachments.map((f) => f.fileId) },
          uploadedById: userId,
          messageId: null,
        },
        data: { messageId: created.message.id },
      })
    }

    const senderRefs = await hydrateRefsForReader(userId, role, refsResult.refs)
    ack?.({
      ok: true,
      message: { ...message, references: senderRefs, serverSeq, updatedSeq },
    })

    const roomName = room(conversation.id)
    const delivery = messageDelivery({
      parentMessageId: created.message.parentMessageId,
      alsoSendToMain: created.message.alsoSendToMain,
    })
    if (delivery.emitMain) {
      await emitMessageWithRefs(io, roomName, refsResult.refs, 'chat:message', (references) => ({
        ...message,
        references,
        serverSeq,
        updatedSeq,
      }))
    }

    if (data.parentMessageId) {
      await emitMessageWithRefs(
        io,
        roomName,
        refsResult.refs,
        'chat:thread:message',
        (references) => ({
          parentMessageId: data.parentMessageId,
          message: { ...message, references, serverSeq, updatedSeq },
        }),
      )
      await bumpThreadParent(io, conversation.id, data.parentMessageId)
    }

    await prisma.conversation.update({
      where: { id: conversation.id },
      data: { updatedAt: new Date() },
    })
    await touchAccountActivityForConversation(conversation, created.message.sentAt)
    broadcastConversationUpdated(io, conversation, message.sentAt)

    maybeTriggerGhazi({
      io,
      conversation,
      mentionUserIds: mentionsNorm.userIds,
      triggerMessageId: created.message.id,
      content: data.content,
      triggeredById: userId,
    })

    const mentionRecipientIds = (
      await resolveMentionRecipients(io, conversation, mentionsNorm, userId)
    ).filter((id) => id !== GHAZI_USER_ID)

    if (data.parentMessageId) {
      void buildSharedRolesForConversation(
        conversation.id,
        conversation.projectId,
        userId,
        mentionRecipientIds,
      ).then((recipientRoles) => {
        void dispatchForThreadReply({
          io,
          conversation,
          parentMessageId: data.parentMessageId!,
          message,
          senderId: userId,
          content: data.content,
          recipientRoles,
        })
        if (mentionRecipientIds.length > 0) {
          void dispatchForMentions({
            io,
            conversation,
            message,
            mentionRecipientIds,
            mentionsNorm,
            content: data.content,
            recipientRoles,
          })
        }
      })
    } else {
      void buildSharedRolesForConversation(
        conversation.id,
        conversation.projectId,
        userId,
        mentionRecipientIds,
      ).then((recipientRoles) => {
        void dispatchForMessage({
          io,
          conversation,
          message,
          mentionsNorm,
          senderId: userId,
          content: data.content,
          recipientRoles,
        })
        if (mentionRecipientIds.length > 0) {
          void dispatchForMentions({
            io,
            conversation,
            message,
            mentionRecipientIds,
            mentionsNorm,
            content: data.content,
            recipientRoles,
          })
        }
      })
    }

    const urls = extractUrls(data.content)
    if (urls.length > 0) {
      fetchLinkPreview(urls[0])
        .then(async (preview) => {
          if (!preview) return
          const updated = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
            const row = await tx.message.update({
              where: { id: message.id },
              data: {
                metadata: {
                  ...((message.metadata as Record<string, unknown> | null) || {}),
                  linkPreview: preview as unknown as Prisma.InputJsonObject,
                },
              },
              include: MESSAGE_INCLUDE,
            })
            return { ...row, updatedSeq: await bumpUpdatedSeq(tx, conversation.id, message.id) }
          })
          const signed = await signMessageWithSeq(updated)
          io.to(room(conversation.id)).emit('chat:message:updated', signed)
        })
        .catch((err) => logger.error({ err }, 'link preview failed'))
    }
  } catch (err) {
    logger.error({ err }, 'chat:send failed')
    ack?.({ ok: false, error: 'send-failed' })
  }
}
