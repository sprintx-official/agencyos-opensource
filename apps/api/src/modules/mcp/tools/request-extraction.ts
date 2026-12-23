import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { requestExtractionSchema } from '@agencyos/validation'
import { prisma } from '../../../shared/lib/prisma'
import { attachmentAccessWhere } from '../lib/attachment-access'
import { enqueueExtraction } from '../../file-intelligence/worker'
import { PRIORITY } from '../../file-intelligence/queue'
import { recordAudit } from '../../file-intelligence/audit.service'

const inputSchema = requestExtractionSchema

type Input = z.infer<typeof inputSchema>
type Output = { queued: boolean; status: string }

export const requestExtractionTool = defineTool<Input, Output>({
  name: 'request_extraction',
  description:
    "Queue or re-prioritize an extraction for an attachment. Useful when get_extraction_status returns NOT_QUEUED, or when a previous attempt failed and you want to retry. priority='user' jumps the queue; 'background' uses normal upload priority.",
  inputSchema,
  handler: async (input, ctx) => {
    const attachment = await prisma.attachment.findFirst({
      where: attachmentAccessWhere(ctx, input.attachmentId),
      select: {
        id: true,
        storageKey: true,
        mimeType: true,
        fileName: true,
        fileSize: true,
        extraction: { select: { status: true } },
      },
    })
    if (!attachment) return makeError('not_found', 'Attachment not found or access denied')

    // Don't double-enqueue an in-flight job — that races with the worker on the same R2 keys.
    const currentStatus = attachment.extraction?.status
    if (currentStatus === 'PROCESSING' || currentStatus === 'PENDING') {
      return makeOk({ queued: false, status: currentStatus })
    }

    await prisma.attachmentExtraction.upsert({
      where: { attachmentId: attachment.id },
      update: { status: 'PENDING', errorCode: null, errorMessage: null },
      create: { attachmentId: attachment.id, status: 'PENDING', extractor: 'pending' },
    })

    await enqueueExtraction({
      attachmentId: attachment.id,
      storageKey: attachment.storageKey,
      mimeType: attachment.mimeType,
      fileName: attachment.fileName,
      fileSize: attachment.fileSize,
      priority: input.priority === 'user' ? PRIORITY.user : PRIORITY.background,
    })

    await recordAudit({
      attachmentId: attachment.id,
      event: 'queued',
      source: 'mcp.request_extraction',
      actorUserId: ctx.userId,
      metadata: { priority: input.priority },
    })

    return makeOk({ queued: true, status: 'PENDING' })
  },
})
