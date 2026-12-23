import type { Prisma, FileType } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { buildFileListWhere, fileIncludes } from './files.access.service'
import { projectAttachmentFileSize } from '../uploads/uploads.file-size'

const SORT_BY: Record<string, Prisma.AttachmentOrderByWithRelationInput> = {
  recent: { createdAt: 'desc' },
  oldest: { createdAt: 'asc' },
  largest: { fileSize: 'desc' },
  smallest: { fileSize: 'asc' },
  'name-asc': { fileName: 'asc' },
}

export interface ListFilesArgs {
  userId: string
  role: string
  accountId?: string
  projectId?: string
  deliverableId?: string
  fileType?: string
  search?: string
  sort?: string
  extractionStatus?: string
  page: number
  limit: number
  clientProjectIds?: readonly string[]
}

export type FileWithIncludes = Prisma.AttachmentGetPayload<{ include: typeof fileIncludes }>
type RawFile = FileWithIncludes

export async function listFiles(args: ListFilesArgs) {
  const where: Prisma.AttachmentWhereInput = {
    deletedAt: null,
    parentAttachmentId: null,
    ...buildFileListWhere(args.userId, args.role, args.clientProjectIds),
    ...(args.accountId ? { accountId: args.accountId } : {}),
    ...(args.projectId ? { projectId: args.projectId } : {}),
    ...(args.deliverableId ? { deliverableId: args.deliverableId } : {}),
    ...(args.fileType ? { fileType: args.fileType as FileType } : {}),
    ...(args.search ? { fileName: { contains: args.search, mode: 'insensitive' as const } } : {}),
    ...extractionStatusFilter(args.extractionStatus),
  }

  const orderBy = SORT_BY[args.sort ?? 'recent'] ?? SORT_BY.recent
  const skip = (args.page - 1) * args.limit

  const [files, total] = await Promise.all([
    prisma.attachment.findMany({ where, include: fileIncludes, orderBy, skip, take: args.limit }),
    prisma.attachment.count({ where }),
  ])

  const archiveCounts = await archiveChildStatusCounts(files)
  const projected = files.map((f: RawFile) => projectFileExtraction(f, archiveCounts.get(f.id)))

  return {
    data: projected,
    meta: {
      total,
      page: args.page,
      limit: args.limit,
      totalPages: Math.ceil(total / args.limit),
    },
  }
}

export async function getFile(id: string): Promise<RawFile | null> {
  return prisma.attachment.findFirst({ where: { id, deletedAt: null }, include: fileIncludes })
}

export async function getFileForDownload(id: string) {
  return prisma.attachment.findFirst({ where: { id, deletedAt: null } })
}

export async function getFileWithShares(id: string): Promise<RawFile | null> {
  return prisma.attachment.findFirst({ where: { id, deletedAt: null }, include: fileIncludes })
}

export async function softDeleteFile(id: string) {
  await prisma.attachment.update({ where: { id }, data: { deletedAt: new Date() } })
}

interface ArchiveCounts {
  total: number
  failed: number
}

// "NOT_QUEUED" is a synthetic UI status meaning the row simply doesn't exist
// in attachmentExtraction yet; translates to a `extraction: null` filter.
function extractionStatusFilter(status?: string): Prisma.AttachmentWhereInput {
  if (!status) return {}
  if (status === 'NOT_QUEUED') return { extraction: { is: null } }
  return {
    extraction: {
      is: {
        status: status as
          | 'PENDING'
          | 'PROCESSING'
          | 'EXTRACTED'
          | 'FAILED'
          | 'CANCELLED'
          | 'UNSUPPORTED',
      },
    },
  }
}

// Two passes (total + failed) instead of a per-row count, because Prisma's
// _count include can only carry one where filter per relation.
async function archiveChildStatusCounts(files: RawFile[]): Promise<Map<string, ArchiveCounts>> {
  const parents = files.filter((f) => (f._count?.archiveChildren ?? 0) > 0).map((f) => f.id)
  if (parents.length === 0) return new Map()

  const failedAgg = (await prisma.attachment.groupBy({
    by: ['parentAttachmentId'],
    where: {
      parentAttachmentId: { in: parents },
      deletedAt: null,
      extraction: { is: { status: 'FAILED' } },
    },
    _count: { _all: true },
  })) as Array<{ parentAttachmentId: string | null; _count: { _all: number } }>

  const failedByParent = new Map<string, number>()
  for (const row of failedAgg) {
    if (row.parentAttachmentId) {
      failedByParent.set(row.parentAttachmentId, row._count._all)
    }
  }

  const out = new Map<string, ArchiveCounts>()
  for (const f of files) {
    const total = f._count?.archiveChildren ?? 0
    if (total === 0) continue
    out.set(f.id, { total, failed: failedByParent.get(f.id) ?? 0 })
  }
  return out
}

export function projectFileExtraction(file: RawFile, archive?: ArchiveCounts) {
  const ext = file.extraction
  const manifest = (ext?.manifest ?? {}) as Record<string, unknown>
  const { extraction: _e, _count: _c, ...rest } = file as RawFile & { _count?: unknown }
  void _e
  void _c
  return {
    ...projectAttachmentFileSize(rest),
    extractionStatus: ext?.status ?? 'NOT_QUEUED',
    extractionManifest: {
      main: !!manifest.main,
      transcript: !!manifest.transcript,
      figureCount: Array.isArray(manifest.figures) ? manifest.figures.length : 0,
      frameCount: Array.isArray(manifest.frames) ? manifest.frames.length : 0,
    },
    detectedLang: ext?.detectedLang ?? null,
    errorCode: ext?.errorCode ?? null,
    errorMessage: ext?.errorMessage ?? null,
    childCount: archive?.total ?? 0,
    childFailedCount: archive?.failed ?? 0,
  }
}
