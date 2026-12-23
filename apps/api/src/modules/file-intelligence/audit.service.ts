import { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'

type ExtractionAuditEvent =
  | 'queued'
  | 'started'
  | 'succeeded'
  | 'failed'
  | 'retried'
  | 'cancelled'
  | 'reextracted'

// Callers tag every row so system retries can be told apart from user actions.
type AuditSource =
  | 'worker'
  | 'manual'
  | 'mcp.request_extraction'
  | 'archive-child'
  | 'project-make-ai-ready'
  | 'backfill'

export interface RecordAuditArgs {
  attachmentId: string
  event: ExtractionAuditEvent
  source: AuditSource
  actorUserId?: string | null
  extractor?: string | null
  extractorVer?: string | null
  errorCode?: string | null
  metadata?: Record<string, unknown>
}

export async function recordAudit(args: RecordAuditArgs): Promise<void> {
  const metadata: Prisma.InputJsonValue = {
    source: args.source,
    ...(args.metadata ?? {}),
  }
  await prisma.attachmentExtractionAudit.create({
    data: {
      attachmentId: args.attachmentId,
      event: args.event,
      actorUserId: args.actorUserId ?? null,
      extractor: args.extractor ?? null,
      extractorVer: args.extractorVer ?? null,
      errorCode: args.errorCode ?? null,
      metadata,
    },
  })
}

export async function listAudit(attachmentId: string) {
  return prisma.attachmentExtractionAudit.findMany({
    where: { attachmentId },
    orderBy: { createdAt: 'desc' },
    take: 50,
  })
}
