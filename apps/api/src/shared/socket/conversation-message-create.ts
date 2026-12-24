import type { Server } from 'socket.io'
import { Prisma } from '@prisma/client'
import { prisma } from '../lib/prisma'
import { mayUse } from '../access/access-state'
import { MESSAGE_INCLUDE } from './conversation-message-shared'
import { nextSeq } from '../../modules/chat-sync/seq'
import { signAllAvatars } from '../lib/avatar'
import { hydrateRefsForReader, type ReferenceInput } from './conversation-references'
import { emitWithHydratedReferences } from './chat-message-emit'
import { withLatestThreadReply } from '../lib/message-thread-preview'

export async function emitMessageWithRefs(
  io: Server,
  roomName: string,
  refs: ReferenceInput[],
  event: string,
  buildPayload: (references: unknown[]) => Record<string, unknown>,
): Promise<void> {
  if (refs.length > 0) {
    await emitWithHydratedReferences(io, roomName, refs, async (forUser) => {
      if (!mayUse(forUser.userId, ['conversations'])) return
      io.to(`user:${forUser.userId}`).emit(event, buildPayload(forUser.references))
    })
  } else {
    io.to(roomName).emit(event, buildPayload([]))
  }
}

export function toSeqNumber(value: bigint | null): number | null {
  return value == null ? null : Number(value)
}

export async function signMessageWithSeq(
  message: { serverSeq: bigint | null; updatedSeq: bigint | null } & Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const signed = (await signAllAvatars(withLatestThreadReply(message as CreatedMessage))) as Record<
    string,
    unknown
  >
  return {
    ...signed,
    ...(message.deletedAt ? { content: '', metadata: {} } : {}),
    serverSeq: toSeqNumber(message.serverSeq),
    updatedSeq: toSeqNumber(message.updatedSeq),
  }
}

export async function resolveDedupCallback(
  existing: CreatedMessage,
  userId: string,
  role: string,
  callback?: (res: { ok: boolean; message?: Record<string, unknown>; error?: string }) => void,
): Promise<void> {
  const ack = await buildDedupAck(existing, userId, role)
  if (ack.collision) {
    callback?.({ ok: false, error: 'client-message-id-collision' })
  } else {
    callback?.({ ok: true, message: ack.message })
  }
}

async function buildDedupAck(
  existing: CreatedMessage,
  userId: string,
  role: string,
): Promise<{ collision: true } | { collision: false; message: Record<string, unknown> }> {
  if (existing.senderId !== userId) return { collision: true }
  const signed = await signAllAvatars(withLatestThreadReply(existing))
  if (existing.deletedAt) {
    return {
      collision: false,
      message: {
        ...signed,
        content: '',
        metadata: {},
        references: [],
        serverSeq: toSeqNumber(existing.serverSeq),
        updatedSeq: toSeqNumber(existing.updatedSeq),
      },
    }
  }
  const storedRefs = (existing.metadata as { references?: unknown } | null)?.references
  const refs = Array.isArray(storedRefs) ? (storedRefs as ReferenceInput[]) : []
  const senderRefs = await hydrateRefsForReader(userId, role, refs)
  return {
    collision: false,
    message: {
      ...signed,
      references: senderRefs,
      serverSeq: toSeqNumber(existing.serverSeq),
      updatedSeq: toSeqNumber(existing.updatedSeq),
    },
  }
}

type PrismaClientForCreate = Pick<typeof prisma, '$transaction' | 'message'>

export async function isQuotableMessage(
  client: Pick<typeof prisma, 'message'>,
  conversationId: string,
  quotedMessageId: string,
): Promise<boolean> {
  const quoted = await client.message.findUnique({
    where: { id: quotedMessageId },
    select: { conversationId: true, deletedAt: true },
  })
  return quoted != null && quoted.conversationId === conversationId && quoted.deletedAt == null
}

export interface CreateMessageInput {
  conversationId: string
  senderId: string
  content: string
  senderType?: Prisma.MessageUncheckedCreateInput['senderType']
  platform?: Prisma.MessageUncheckedCreateInput['platform']
  messageType?: Prisma.MessageUncheckedCreateInput['messageType']
  sentAt?: Date
  metadata?: Prisma.InputJsonValue
  projectId?: string | null
  accountId?: string | null
  parentMessageId?: string | null
  quotedMessageId?: string | null
  alsoSendToMain?: boolean
  clientMessageId?: string | null
}

export function mainTimelineWhere(conversationId: string) {
  return {
    conversationId,
    deletedAt: null,
    AND: [{ OR: [{ parentMessageId: null }, { alsoSendToMain: true }] }],
  }
}

export function messageDelivery(message: {
  parentMessageId: string | null
  alsoSendToMain: boolean
}) {
  return {
    emitMain: message.parentMessageId === null || message.alsoSendToMain,
    emitThread: message.parentMessageId !== null,
  }
}

export type CreatedMessage = Prisma.MessageGetPayload<{ include: typeof MESSAGE_INCLUDE }>

export type CreateMessageResult =
  | { deduped: false; message: CreatedMessage }
  | { deduped: true; message: CreatedMessage }

export async function createMessageInTx(
  client: PrismaClientForCreate,
  input: CreateMessageInput,
): Promise<CreateMessageResult> {
  const written = await client.$transaction(async (tx: Prisma.TransactionClient) => {
    if (input.clientMessageId) {
      const existing = await tx.message.findUnique({
        where: {
          conversationId_clientMessageId: {
            conversationId: input.conversationId,
            clientMessageId: input.clientMessageId,
          },
        },
        select: { id: true },
      })
      if (existing) return { deduped: true as const, id: existing.id }
    }

    const seq = await nextSeq(tx, input.conversationId)
    const created = await tx.message.create({
      data: {
        conversationId: input.conversationId,
        senderType: input.senderType ?? 'TEAM_MEMBER',
        senderId: input.senderId,
        content: input.content,
        platform: input.platform ?? 'INTERNAL',
        messageType: input.messageType ?? 'TEXT',
        sentAt: input.sentAt ?? new Date(),
        metadata: input.metadata ?? {},
        projectId: input.projectId ?? null,
        accountId: input.accountId ?? null,
        parentMessageId: input.parentMessageId ?? null,
        quotedMessageId: input.quotedMessageId ?? null,
        alsoSendToMain: input.parentMessageId ? input.alsoSendToMain === true : false,
        clientMessageId: input.clientMessageId ?? null,
        serverSeq: seq,
        updatedSeq: seq,
      },
      select: { id: true },
    })
    return { deduped: false as const, id: created.id }
  })

  const message = (await client.message.findUnique({
    where: { id: written.id },
    include: MESSAGE_INCLUDE,
  })) as CreatedMessage | null
  if (!message) throw new Error(`message ${written.id} not found after create`)
  return { deduped: written.deduped, message }
}
