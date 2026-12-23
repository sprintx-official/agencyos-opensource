import path from 'node:path'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import type {
  BulkCareersEmailDismissDTO,
  CandidateDTO,
  CareersEmailCandidateDTO,
  CareersEmailIntegrationDTO,
} from '@agencyos/types'
import { prisma } from '../../shared/lib/prisma'
import { uploadFile } from '../../shared/lib/storage'
import {
  CareersEmailClientError,
  careersEmailMailbox,
  getCareersEmailClient,
  isCareersEmailConfigured,
  type GraphMessage,
} from './careers-email.client'
import {
  DOCX_MIME,
  MAX_RESUME_BYTES,
  chooseDefaultAttachment,
  isSupportedResumeAttachment,
  type GraphFileAttachment,
} from './careers-email-attachments'
import { groupCareersEmailRows, type CareersEmailDedupRow } from './careers-email-dedup'
import { candidateInclude, toCandidateDTO } from './hiring.dto'
import { isUniqueViolation } from '../_shared/prisma-errors'

type CareersEmailErrorCode =
  | 'NOT_CONFIGURED'
  | 'GRAPH_UNAVAILABLE'
  | 'NOT_FOUND'
  | 'INVALID_ATTACHMENT'
  | 'CONFLICT'

export class CareersEmailError extends Error {
  constructor(
    readonly code: CareersEmailErrorCode,
    message: string,
    readonly candidateId?: string,
  ) {
    super(message)
    this.name = 'CareersEmailError'
  }
}

interface CareersEmailAttachmentRequest {
  messageId: string
  attachmentId: string
}

interface ImportCareersEmailCandidateRequest extends CareersEmailAttachmentRequest {
  name: string
}

interface CareersEmailAttachment {
  bytes: Buffer
  fileName: string
  mimeType: string
  size: number
}

const emailSchema = z.string().trim().email().max(200)

function mapClientError(error: unknown): never {
  if (error instanceof CareersEmailClientError) {
    if (error.code === 'NOT_CONFIGURED') {
      throw new CareersEmailError('NOT_CONFIGURED', 'Careers email integration is not configured')
    }
    if (error.status === 404) {
      throw new CareersEmailError('NOT_FOUND', 'Email or attachment is no longer available')
    }
    throw new CareersEmailError('GRAPH_UNAVAILABLE', 'Microsoft careers email is unavailable')
  }
  throw error
}

function sender(message: GraphMessage): { name: string; email: string } | null {
  const parsedEmail = emailSchema.safeParse(message.from?.emailAddress?.address)
  if (!parsedEmail.success) return null
  const displayName = message.from?.emailAddress?.name?.trim()
  return {
    name: displayName || parsedEmail.data.split('@')[0] || parsedEmail.data,
    email: parsedEmail.data,
  }
}

function receivedAt(message: GraphMessage): Date | null {
  if (!message.receivedDateTime) return null
  const value = new Date(message.receivedDateTime)
  return Number.isNaN(value.getTime()) ? null : value
}

function attachmentMimeType(attachment: GraphFileAttachment): string {
  return attachment.name.toLowerCase().endsWith('.docx') ? DOCX_MIME : 'application/pdf'
}

function safeFileName(value: string): string {
  const cleaned = [...path.basename(value)]
    .filter((character) => {
      const code = character.charCodeAt(0)
      return code > 31 && code !== 127
    })
    .join('')
    .trim()
    .slice(0, 255)
  return cleaned || 'resume'
}

function eligibleAttachments(message: GraphMessage): GraphFileAttachment[] {
  return (message.attachments ?? []).filter(isSupportedResumeAttachment)
}

function selectedAttachment(message: GraphMessage, attachmentId: string): GraphFileAttachment {
  const attachment = (message.attachments ?? []).find((value) => value.id === attachmentId)
  if (!attachment) {
    throw new CareersEmailError('NOT_FOUND', 'Attachment is no longer available')
  }
  if (!isSupportedResumeAttachment(attachment)) {
    throw new CareersEmailError(
      'INVALID_ATTACHMENT',
      'Selected attachment is not a supported resume',
    )
  }
  return attachment
}

async function authoritativeMessage(messageId: string): Promise<GraphMessage> {
  try {
    return await getCareersEmailClient().getMessage(messageId)
  } catch (error) {
    return mapClientError(error)
  }
}

export function getCareersEmailIntegration(): CareersEmailIntegrationDTO {
  return {
    configured: isCareersEmailConfigured(),
    mailbox: careersEmailMailbox(),
  }
}

interface CareersEmailCandidateRow extends CareersEmailDedupRow {
  dto: CareersEmailCandidateDTO
}

interface CareersEmailCandidateGroup {
  candidate: CareersEmailCandidateDTO
  messageIds: string[]
}

async function listCareersEmailCandidateGroups(
  now = new Date(),
): Promise<CareersEmailCandidateGroup[]> {
  if (!isCareersEmailConfigured()) {
    throw new CareersEmailError('NOT_CONFIGURED', 'Careers email integration is not configured')
  }
  const since = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
  let messages: GraphMessage[]
  try {
    messages = await getCareersEmailClient().listMessagesSince(since)
  } catch (error) {
    return mapClientError(error)
  }

  const messageIds = messages.map((message) => message.id)
  const [imported, dismissed]: Array<Array<{ microsoftMessageId: string }>> = messageIds.length
    ? await Promise.all([
        prisma.hiringEmailImport.findMany({
          where: { microsoftMessageId: { in: messageIds } },
          select: { microsoftMessageId: true },
        }),
        prisma.hiringEmailDismissal.findMany({
          where: { microsoftMessageId: { in: messageIds } },
          select: { microsoftMessageId: true },
        }),
      ])
    : [[], []]
  const hiddenIds = new Set([...imported, ...dismissed].map((value) => value.microsoftMessageId))
  const rows: CareersEmailCandidateRow[] = []

  for (const message of messages) {
    if (hiddenIds.has(message.id)) continue
    const author = sender(message)
    const received = receivedAt(message)
    if (!author || !received || received < since || received > now) continue
    const attachments = eligibleAttachments(message)
    const defaultAttachment = chooseDefaultAttachment(attachments)
    if (!defaultAttachment) continue
    const dto: CareersEmailCandidateDTO = {
      messageId: message.id,
      proposedName: author.name,
      senderEmail: author.email,
      subject: message.subject?.trim() || '(No subject)',
      receivedAt: received.toISOString(),
      attachments: attachments.map((attachment) => ({
        id: attachment.id,
        fileName: safeFileName(attachment.name),
        mimeType: attachmentMimeType(attachment),
        size: attachment.size,
      })),
      defaultAttachmentId: defaultAttachment.id,
    }
    rows.push({
      ...dto,
      dto,
      cvFileName: safeFileName(defaultAttachment.name),
      cvSize: defaultAttachment.size,
    })
  }

  return groupCareersEmailRows(rows).map((group) => ({
    candidate: group.canonical.dto,
    messageIds: [group.canonical.messageId, ...group.duplicateMessageIds],
  }))
}

export async function listCareersEmailCandidates(
  now = new Date(),
): Promise<CareersEmailCandidateDTO[]> {
  return (await listCareersEmailCandidateGroups(now)).map((group) => group.candidate)
}

export async function dismissCareersEmailCandidates(
  dismissedById: string,
  messageIds: string[],
): Promise<BulkCareersEmailDismissDTO> {
  const groups = await listCareersEmailCandidateGroups()
  const byCanonicalId = new Map(groups.map((group) => [group.candidate.messageId, group]))
  const dismissedMessageIds = new Set<string>()
  for (const messageId of messageIds) {
    dismissedMessageIds.add(messageId)
    for (const groupedId of byCanonicalId.get(messageId)?.messageIds ?? []) {
      dismissedMessageIds.add(groupedId)
    }
  }
  const ids = [...dismissedMessageIds]
  await prisma.hiringEmailDismissal.createMany({
    data: ids.map((microsoftMessageId) => ({ microsoftMessageId, dismissedById })),
    skipDuplicates: true,
  })
  return { dismissedMessageIds: ids }
}

export async function getCareersEmailAttachment(
  request: CareersEmailAttachmentRequest,
): Promise<CareersEmailAttachment> {
  const message = await authoritativeMessage(request.messageId)
  return downloadSelectedAttachment(message, request)
}

async function downloadSelectedAttachment(
  message: GraphMessage,
  request: CareersEmailAttachmentRequest,
): Promise<CareersEmailAttachment> {
  const attachment = selectedAttachment(message, request.attachmentId)
  let bytes: Buffer
  try {
    bytes = await getCareersEmailClient().downloadAttachment(
      request.messageId,
      request.attachmentId,
    )
  } catch (error) {
    return mapClientError(error)
  }
  if (bytes.length === 0 || bytes.length > MAX_RESUME_BYTES) {
    throw new CareersEmailError('INVALID_ATTACHMENT', 'Resume attachment has an invalid size')
  }
  return {
    bytes,
    fileName: safeFileName(attachment.name),
    mimeType: attachmentMimeType(attachment),
    size: bytes.length,
  }
}

export async function importCareersEmailCandidate(
  importedById: string,
  request: ImportCareersEmailCandidateRequest,
): Promise<CandidateDTO> {
  const existing = await prisma.hiringEmailImport.findUnique({
    where: { microsoftMessageId: request.messageId },
    select: { candidateId: true },
  })
  if (existing) {
    throw new CareersEmailError('CONFLICT', 'This email was already imported', existing.candidateId)
  }

  const message = await authoritativeMessage(request.messageId)
  const author = sender(message)
  const received = receivedAt(message)
  if (!author || !received) {
    throw new CareersEmailError('INVALID_ATTACHMENT', 'Email sender or received date is invalid')
  }
  const resume = await downloadSelectedAttachment(message, request)
  const uploaded = await uploadFile(resume.bytes, resume.fileName, resume.mimeType, 'resumes')
  const applicationMessage =
    message.body?.content?.split('\u0000').join('').trim().slice(0, 20_000) || null

  try {
    const created = await prisma.$transaction(async (transaction: Prisma.TransactionClient) => {
      const candidate = await transaction.candidate.create({
        data: {
          name: request.name,
          email: author.email,
          applicationMessage,
          applicationEmailSubject: message.subject?.trim() || null,
          applicationEmailReceivedAt: received,
          resumeStorageKey: uploaded.storageKey,
          resumeFileName: resume.fileName,
          createdById: importedById,
        },
        include: candidateInclude,
      })
      await transaction.hiringEmailImport.create({
        data: {
          microsoftMessageId: request.messageId,
          microsoftAttachmentId: request.attachmentId,
          attachmentFileName: resume.fileName,
          candidateId: candidate.id,
          importedById,
        },
      })
      return candidate
    })
    return toCandidateDTO(created)
  } catch (error) {
    if (isUniqueViolation(error)) {
      const winner = await prisma.hiringEmailImport.findUnique({
        where: { microsoftMessageId: request.messageId },
        select: { candidateId: true },
      })
      if (winner) {
        throw new CareersEmailError(
          'CONFLICT',
          'This email was already imported',
          winner.candidateId,
        )
      }
    }
    throw error
  }
}
