import type { Server } from 'socket.io'
import type { Prisma } from '@prisma/client'
import {
  chatDeleteSchema,
  chatEditSchema,
  chatPinSchema,
  chatReactSchema,
  chatThreadReadSchema,
} from '@agencyos/validation'
import { prisma } from '../lib/prisma'
import { USER_PUBLIC_SELECT } from '../lib/prisma-selects'
import { logger } from '../lib/logger'
import { signAllAvatars } from '../lib/avatar'
import { checkConversationAccess } from '../lib/conversation-access'
import { isValidEmoji } from './emoji-validation'
import {
  type AuthSocket,
  MESSAGE_INCLUDE,
  rejectInvalid,
  room,
} from './conversation-message-shared'
import { repairThreadParentStats } from './conversation-thread-stats'
import { signMessageWithSeq, toSeqNumber } from './conversation-message-create'
import { bumpUpdatedSeq } from '../../modules/chat-sync/seq'
import { normalizeMentions, type MentionPayload } from './conversation-mentions'
import { notifyNewEditedMentions, replaceMentionMetadata } from './conversation-edit-mentions'
import { advanceThreadRead } from '../lib/thread-reads'

export function registerConversationActionHandlers(io: Server, socket: AuthSocket) {
  const userId = socket.userId!
  const role = socket.userRole!

  socket.on(
    'chat:edit',
    async (
      data: {
        conversationId: string
        messageId: string
        content: string
        mentions?: { userIds: string[]; everyone: boolean; here: boolean }
      },
      callback?: (res: { ok: boolean; message?: unknown; error?: string }) => void,
    ) => {
      if (rejectInvalid(chatEditSchema, data, callback)) return
      try {
        const access = await checkConversationAccess(userId, role, data.conversationId, 'write')
        if (!access.ok) {
          callback?.({ ok: false, error: access.reason })
          return
        }
        const existing = await prisma.message.findUnique({
          where: { id: data.messageId },
          select: { senderId: true, conversationId: true, deletedAt: true, metadata: true },
        })
        if (!existing || existing.deletedAt || existing.conversationId !== data.conversationId) {
          callback?.({ ok: false, error: 'not-found' })
          return
        }
        if (existing.senderId !== userId) {
          callback?.({ ok: false, error: 'forbidden' })
          return
        }
        const previousMentions = normalizeMentions(
          (existing.metadata as { mentions?: MentionPayload } | null)?.mentions,
        )
        const nextMentions =
          data.mentions === undefined ? previousMentions : normalizeMentions(data.mentions)
        const updated = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
          const m = await tx.message.update({
            where: { id: data.messageId },
            data: {
              content: data.content,
              isEdited: true,
              editedAt: new Date(),
              editedById: userId,
              ...(data.mentions === undefined
                ? {}
                : { metadata: replaceMentionMetadata(existing.metadata, nextMentions) }),
            },
            include: MESSAGE_INCLUDE,
          })
          const seq = await bumpUpdatedSeq(tx, data.conversationId, data.messageId)
          return { ...m, updatedSeq: seq }
        })
        const signed = await signMessageWithSeq(updated)
        io.to(room(data.conversationId)).emit('chat:message:updated', signed)
        callback?.({ ok: true, message: signed })
        if (data.mentions !== undefined) {
          void notifyNewEditedMentions({
            io,
            conversation: access.conversation,
            message: updated,
            previousMentions,
            nextMentions,
            senderId: userId,
            content: data.content,
          }).catch((notifyErr) => {
            logger.error({ notifyErr, messageId: data.messageId }, 'edited mention dispatch failed')
          })
        }
      } catch (err) {
        logger.error({ err }, 'chat:edit failed')
        callback?.({ ok: false, error: 'edit-failed' })
      }
    },
  )

  socket.on(
    'chat:delete',
    async (
      data: { conversationId: string; messageId: string },
      callback?: (res: { ok: boolean; error?: string }) => void,
    ) => {
      if (rejectInvalid(chatDeleteSchema, data, callback)) return
      try {
        const access = await checkConversationAccess(userId, role, data.conversationId, 'write')
        if (!access.ok) {
          callback?.({ ok: false, error: access.reason })
          return
        }
        const existing = await prisma.message.findUnique({
          where: { id: data.messageId },
          select: { senderId: true, conversationId: true, parentMessageId: true, deletedAt: true },
        })
        if (!existing || existing.deletedAt || existing.conversationId !== data.conversationId) {
          callback?.({ ok: false, error: 'not-found' })
          return
        }
        const canDelete = existing.senderId === userId || role === 'OWNER'
        if (!canDelete) {
          callback?.({ ok: false, error: 'forbidden' })
          return
        }
        const deletedAt = new Date()
        const seq = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
          await tx.message.update({ where: { id: data.messageId }, data: { deletedAt } })
          const deletedSeq = await bumpUpdatedSeq(tx, data.conversationId, data.messageId)
          if (existing.parentMessageId) {
            await repairThreadParentStats(existing.parentMessageId, tx)
            await bumpUpdatedSeq(tx, data.conversationId, existing.parentMessageId)
          }
          return deletedSeq
        })
        io.to(room(data.conversationId)).emit('chat:message:deleted', {
          conversationId: data.conversationId,
          messageId: data.messageId,
          parentMessageId: existing.parentMessageId,
          deletedAt,
          updatedSeq: toSeqNumber(seq),
        })
        callback?.({ ok: true })
      } catch (err) {
        logger.error({ err }, 'chat:delete failed')
        callback?.({ ok: false, error: 'delete-failed' })
      }
    },
  )

  socket.on(
    'chat:react',
    async (
      data: { conversationId: string; messageId: string; emoji: string; react?: boolean },
      callback?: (res: { ok: boolean; error?: string }) => void,
    ) => {
      if (rejectInvalid(chatReactSchema, data, callback)) return
      if (!isValidEmoji(data.emoji)) {
        callback?.({ ok: false, error: 'invalid-payload' })
        return
      }
      try {
        const access = await checkConversationAccess(userId, role, data.conversationId, 'write')
        if (!access.ok) {
          callback?.({ ok: false, error: access.reason })
          return
        }
        const target = await prisma.message.findUnique({
          where: { id: data.messageId },
          select: { conversationId: true, parentMessageId: true, deletedAt: true },
        })
        if (!target || target.deletedAt || target.conversationId !== data.conversationId) {
          callback?.({ ok: false, error: 'not-found' })
          return
        }
        const { reactions, seq } = await prisma.$transaction(
          async (tx: Prisma.TransactionClient) => {
            const existing = await tx.messageReaction.findUnique({
              where: {
                messageId_userId_emoji: { messageId: data.messageId, userId, emoji: data.emoji },
              },
              select: { id: true },
            })
            if (data.react === true) {
              await tx.messageReaction.upsert({
                where: {
                  messageId_userId_emoji: {
                    messageId: data.messageId,
                    userId,
                    emoji: data.emoji,
                  },
                },
                update: {},
                create: { messageId: data.messageId, userId, emoji: data.emoji },
              })
            } else if (data.react === false) {
              await tx.messageReaction.deleteMany({
                where: { messageId: data.messageId, userId, emoji: data.emoji },
              })
            } else if (existing) {
              await tx.messageReaction.delete({ where: { id: existing.id } })
            } else {
              await tx.messageReaction.create({
                data: { messageId: data.messageId, userId, emoji: data.emoji },
              })
            }
            const nextSeq = await bumpUpdatedSeq(tx, data.conversationId, data.messageId)
            const rows = await tx.messageReaction.findMany({
              where: { messageId: data.messageId },
              include: { user: { select: USER_PUBLIC_SELECT } },
            })
            return { reactions: rows, seq: nextSeq }
          },
        )
        const signed = await signAllAvatars(reactions)
        io.to(room(data.conversationId)).emit('chat:reaction', {
          conversationId: data.conversationId,
          messageId: data.messageId,
          parentMessageId: target.parentMessageId,
          reactions: signed,
          updatedSeq: toSeqNumber(seq),
        })
        callback?.({ ok: true })
      } catch (err) {
        logger.error({ err }, 'chat:react failed')
        callback?.({ ok: false, error: 'react-failed' })
      }
    },
  )

  socket.on(
    'chat:pin',
    async (
      data: { conversationId: string; messageId: string; pin: boolean },
      callback?: (res: { ok: boolean; error?: string }) => void,
    ) => {
      if (rejectInvalid(chatPinSchema, data, callback)) return
      try {
        const access = await checkConversationAccess(userId, role, data.conversationId, 'write')
        if (!access.ok) {
          callback?.({ ok: false, error: access.reason })
          return
        }
        const target = await prisma.message.findUnique({
          where: { id: data.messageId },
          select: { senderId: true, conversationId: true, deletedAt: true },
        })
        if (!target || target.deletedAt || target.conversationId !== data.conversationId) {
          callback?.({ ok: false, error: 'not-found' })
          return
        }
        const canPin = target.senderId === userId || role === 'OWNER'
        if (!canPin) {
          callback?.({ ok: false, error: 'forbidden' })
          return
        }
        const updated = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
          const m = await tx.message.update({
            where: { id: data.messageId },
            data: data.pin
              ? { isPinned: true, pinnedAt: new Date(), pinnedById: userId }
              : { isPinned: false, pinnedAt: null, pinnedById: null },
            include: MESSAGE_INCLUDE,
          })
          const seq = await bumpUpdatedSeq(tx, data.conversationId, data.messageId)
          return { ...m, updatedSeq: seq }
        })
        const signed = await signMessageWithSeq(updated)
        io.to(room(data.conversationId)).emit('chat:message:updated', signed)
        callback?.({ ok: true })
      } catch (err) {
        logger.error({ err }, 'chat:pin failed')
        callback?.({ ok: false, error: 'pin-failed' })
      }
    },
  )

  socket.on(
    'chat:thread:read',
    async (
      data: {
        conversationId: string
        parentMessageId: string
        throughMessageId: string
      },
      callback?: (res: { ok: boolean; error?: string }) => void,
    ) => {
      if (rejectInvalid(chatThreadReadSchema, data, callback)) return
      try {
        const access = await checkConversationAccess(userId, role, data.conversationId, 'read')
        if (!access.ok) {
          callback?.({ ok: false, error: access.reason })
          return
        }
        const advanced = await advanceThreadRead({ viewerId: userId, ...data })
        callback?.(advanced ? { ok: true } : { ok: false, error: 'not-found' })
      } catch (err) {
        logger.error({ err }, 'chat:thread:read failed')
        callback?.({ ok: false, error: 'thread-read-failed' })
      }
    },
  )
}
