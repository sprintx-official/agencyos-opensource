import type { z } from 'zod'
import type { commitImportSchema } from '@agencyos/validation'
import { prisma } from '../../shared/lib/prisma'
import { nudgeIfProject, nudgeAccountProjects } from '../project-chat/context-nudge.service'
import { Platform, MeetingType, CredentialType, ImportBatchStatus, Prisma } from '@prisma/client'
import type { MessageInput, ParticipantMapping } from './import.service'
import { platformToMeetingPlatform, parseDurationMinutes } from './import.service'
import {
  createAccountIfNeeded,
  createProjectIfNeeded,
  findOrCreateSalesChannel,
  verifyEntities,
  findOrCreateConversation,
  deduplicateMessages,
  resolveTeamMemberIds,
  autoCreateContacts,
  buildMessageData,
} from './import.transaction-helpers'
import { persistPlatformHandles, persistAccountHandle } from './import.platform-handle-helpers'
import { touchAccountActivityForConversation } from '../accounts/account-activity.service'

type CommitInput = z.infer<typeof commitImportSchema>

export async function commitImport(body: Record<string, unknown>, userId: string) {
  const { platform, deliverableId, rawContent, messages, participantMappings } = body as {
    platform: Platform
    deliverableId: string | null
    rawContent: string
    messages: MessageInput[]
    participantMappings: Record<string, ParticipantMapping>
  }

  const initialSalesChannelId = body.salesChannelId as string | null

  const importResult = await prisma.$transaction(
    async (tx: Prisma.TransactionClient) => {
      const { accountId: resolvedAccountId, createdAccountId } = await createAccountIfNeeded(
        tx,
        body,
        userId,
      )
      const { projectId: resolvedProjectId, createdProjectId } = await createProjectIfNeeded(
        tx,
        body,
        resolvedAccountId,
        userId,
      )
      const resolvedSalesChannelId =
        initialSalesChannelId ||
        (await findOrCreateSalesChannel(tx, body, resolvedAccountId, userId, false))

      await verifyEntities(
        tx,
        resolvedAccountId,
        resolvedProjectId,
        deliverableId,
        createdAccountId,
        createdProjectId,
      )

      const importBatch = await tx.importBatch.create({
        data: {
          importedById: userId,
          platform,
          accountId: resolvedAccountId as string,
          projectId: resolvedProjectId || undefined,
          deliverableId: deliverableId || undefined,
          rawContent,
          messageCount: messages.length,
          participantMappings: participantMappings as Prisma.InputJsonValue,
          status: ImportBatchStatus.IMPORTED,
        },
      })

      const accountHandle = (body.accountHandle as string) || null
      const { conversation, wasExisting } = await findOrCreateConversation(
        tx,
        resolvedAccountId,
        resolvedProjectId,
        platform,
        accountHandle,
        resolvedSalesChannelId,
      )

      const { newMessages, newHashes, newMessageIndices } = await deduplicateMessages(
        tx,
        conversation.id,
        messages,
        wasExisting,
      )
      const teamMemberIds = await resolveTeamMemberIds(tx, participantMappings, platform, userId)
      const autoCreatedContactsMap = await autoCreateContacts(
        tx,
        newMessages,
        participantMappings,
        resolvedAccountId,
      )
      await persistPlatformHandles(
        tx,
        participantMappings,
        platform,
        teamMemberIds,
        autoCreatedContactsMap,
        (body.proTier as string) || null,
      )
      await persistAccountHandle(
        tx,
        resolvedAccountId,
        accountHandle,
        platform,
        (body.proTier as string) || null,
      )

      const messageData = buildMessageData(
        newMessages,
        participantMappings,
        teamMemberIds,
        autoCreatedContactsMap,
        conversation,
        importBatch,
        platform,
        resolvedAccountId,
        resolvedProjectId,
        deliverableId,
        newHashes,
        userId,
      )
      await tx.message.createMany({ data: messageData })

      await assignImportedSeqs(tx, conversation.id)

      const createdMessages = await tx.message.findMany({
        where: { importBatchId: importBatch.id },
        select: { id: true, sentAt: true, content: true },
        orderBy: { sentAt: 'asc' },
      })

      const parserIndexToMessageId = new Map<number, string>()
      for (let i = 0; i < newMessageIndices.length && i < createdMessages.length; i++) {
        parserIndexToMessageId.set(newMessageIndices[i], createdMessages[i].id)
      }

      await tx.importBatch.update({
        where: { id: importBatch.id },
        data: { messageCount: messageData.length },
      })

      // Meetings
      const meetingIds: string[] = []
      const detectedMeetings = (body.detectedMeetings ?? []) as NonNullable<
        CommitInput['detectedMeetings']
      >
      const allCreatedMsgs =
        detectedMeetings.length > 0
          ? await tx.message.findMany({
              where: { importBatchId: importBatch.id },
              select: { id: true, sentAt: true, metadata: true },
              orderBy: { sentAt: 'asc' },
            })
          : []

      for (const dm of detectedMeetings) {
        const startTime = dm.sentAt ? new Date(dm.sentAt) : new Date()
        const durationMin = parseDurationMinutes(dm.duration)
        const endTime = new Date(startTime.getTime() + durationMin * 60 * 1000)
        const meeting = await tx.meeting.create({
          data: {
            title: `Video Call${dm.duration ? ` (${dm.duration})` : ''}`,
            startTime,
            endTime,
            platform: platformToMeetingPlatform(platform),
            meetingType: MeetingType.CLIENT_CALL,
            accountId: resolvedAccountId || undefined,
            projectId: resolvedProjectId || undefined,
            createdById: userId,
            keyOutcomes: dm.hasRecording ? 'Recording available' : null,
          },
        })
        meetingIds.push(meeting.id)
        const callMsg = allCreatedMsgs.find((m) => {
          const meta = (m.metadata as Record<string, unknown>) || {}
          if (meta.systemCardType !== 'VIDEO_CALL') return false
          if (!m.sentAt) return false
          return Math.abs(m.sentAt.getTime() - startTime.getTime()) < 120000
        })
        if (callMsg) {
          const existingMeta = (callMsg.metadata as Record<string, unknown>) || {}
          await tx.message.update({
            where: { id: callMsg.id },
            data: {
              metadata: {
                ...existingMeta,
                meetingId: meeting.id,
                hasTranscript: meeting.transcript ? 'true' : '',
                hasRecording: meeting.recordingStorageKey ? 'true' : '',
              },
            },
          })
        }
      }

      // Credentials
      const credentialsToSave = (body.credentials ?? []) as NonNullable<CommitInput['credentials']>
      const savedCredentialIds: string[] = []
      let defaultEnvId: string | null = null
      if (credentialsToSave.length > 0 && resolvedAccountId) {
        await tx.$executeRawUnsafe(
          `SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`,
          `vault-env:${resolvedAccountId}:${resolvedProjectId || ''}`,
        )
        const existingEnv = await tx.vaultEnvironment.findFirst({
          where: {
            accountId: resolvedAccountId,
            projectId: resolvedProjectId || null,
            deletedAt: null,
          },
          orderBy: { createdAt: 'asc' },
          select: { id: true },
        })
        if (existingEnv) {
          defaultEnvId = existingEnv.id
        } else {
          const createdEnv = await tx.vaultEnvironment.create({
            data: {
              accountId: resolvedAccountId,
              projectId: resolvedProjectId || null,
              name: 'Default',
              kind: 'OTHER',
              createdById: userId,
            },
            select: { id: true },
          })
          defaultEnvId = createdEnv.id
        }
      }
      for (const cred of credentialsToSave) {
        if (cred.action === 'UPDATE' && cred.existingLabel) {
          const existing = await tx.projectCredential.findFirst({
            where: {
              accountId: resolvedAccountId ?? undefined,
              label: cred.existingLabel,
              deletedAt: null,
            },
          })
          if (existing) {
            await tx.projectCredential.update({
              where: { id: existing.id },
              data: {
                value: cred.value as Prisma.InputJsonValue,
                source: cred.source || `Updated from ${platform} import`,
              },
            })
            savedCredentialIds.push(existing.id)
            continue
          }
        }
        const created = await tx.projectCredential.create({
          data: {
            accountId: resolvedAccountId as string,
            projectId: resolvedProjectId || undefined,
            environmentId: defaultEnvId ?? undefined,
            label: cred.label,
            type: cred.type as CredentialType,
            value: cred.value as Prisma.InputJsonValue,
            source: cred.source || `Extracted from ${platform} import`,
            extractedFromMessageId:
              cred.sourceMessageIndex != null
                ? parserIndexToMessageId.get(cred.sourceMessageIndex)
                : undefined,
            createdById: userId,
          },
        })
        savedCredentialIds.push(created.id)
      }

      await tx.conversation.update({
        where: { id: conversation.id },
        data: { updatedAt: new Date() },
      })

      return {
        importBatchId: importBatch.id,
        conversationId: conversation.id,
        messageCount: messageData.length,
        duplicateCount: messages.length - newMessages.length,
        meetingCount: meetingIds.length,
        credentialCount: savedCredentialIds.length,
        meetingIds,
        messages: createdMessages,
        accountId: resolvedAccountId,
        accountContactId: null as string | null,
        createdAccountId,
        createdProjectId,
        projectId: resolvedProjectId,
        salesChannelId: resolvedSalesChannelId,
      }
    },
    { timeout: 60000 },
  )

  let nudgeProjectId = importResult.projectId
  if (!nudgeProjectId && deliverableId) {
    const deliverable = await prisma.deliverable.findUnique({
      where: { id: deliverableId },
      select: { projectId: true },
    })
    nudgeProjectId = deliverable?.projectId ?? null
  }
  if (nudgeProjectId) {
    nudgeIfProject(nudgeProjectId, 'chat', userId)
  } else if (importResult.accountId) {
    // Account-level client chat import → nudge every project chat under the account.
    void nudgeAccountProjects(importResult.accountId, 'chat', userId)
  }

  await touchAccountActivityForConversation({
    accountId: importResult.accountId,
    projectId: importResult.projectId,
  })

  return importResult
}

async function assignImportedSeqs(tx: Prisma.TransactionClient, conversationId: string) {
  await tx.$executeRaw`
    WITH base AS (
      SELECT "msgSeq" AS seq FROM "conversations" WHERE "id" = ${conversationId} FOR UPDATE
    ),
    ordered AS (
      SELECT id,
             ROW_NUMBER() OVER (ORDER BY "sentAt", "id") + (SELECT seq FROM base) AS rn
      FROM "messages"
      WHERE "conversationId" = ${conversationId} AND "serverSeq" IS NULL
    )
    UPDATE "messages" m
    SET "serverSeq" = o.rn, "updatedSeq" = o.rn
    FROM ordered o WHERE m.id = o.id
  `
  await tx.$executeRaw`
    UPDATE "conversations" c
    SET "msgSeq" = GREATEST(
      c."msgSeq",
      COALESCE((SELECT MAX("serverSeq") FROM "messages" m WHERE m."conversationId" = c.id), 0)
    )
    WHERE c."id" = ${conversationId}
  `
}
