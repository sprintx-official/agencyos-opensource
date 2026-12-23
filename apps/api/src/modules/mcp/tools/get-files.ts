import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { isBdEquivalent } from '@agencyos/types'
import { prisma } from '../../../shared/lib/prisma'
import { bdWhereClause } from '../../accounts/accounts.service'
import { decodeCursor, keysetWhere, paginateRows } from '../lib/pagination'
import { presignAttachmentUrl } from '../lib/attachment-presign'
import { buildAccountSourceFilters } from '../lib/attachment-scope'
import { agencyOsEntityUrl } from '../lib/app-url'
import { importedAttachmentFilter } from '../lib/imported-attachment-policy'

const inputSchema = z.object({
  accountId: z.string().uuid().optional(),
  scope: z
    .enum(['all', 'conversations', 'projects', 'deliverables', 'tasks', 'docs'])
    .default('all'),
  parentAttachmentId: z.string().uuid().optional(),
  onlyTopLevel: z.boolean().optional(),
  mimeType: z.string().optional(),
  cursor: z.string().optional(),
  limit: z.number().int().min(1).max(200).default(50),
})

type Input = z.infer<typeof inputSchema>

interface FileItem {
  id: string
  appUrl: string
  fileName: string
  fileType: string
  sizeBytes: number
  mimeType: string
  source: 'conversation' | 'project' | 'deliverable' | 'task' | 'doc' | 'account'
  sourceId: string
  sourceName: string
  uploadedAt: string
  uploadedBy: { id: string; name: string }
  downloadUrl: string | null
  extractionStatus: string
  extractionManifest: {
    main: boolean
    transcript: boolean
    figureCount: number
    frameCount: number
  }
  detectedLang: string | null
  parentAttachmentId: string | null
  childCount: number
}

type Output = {
  items: FileItem[]
  totalCount: number
  hasMore: boolean
  nextCursor: string | null
}

export const getFilesTool = defineTool<Input, Output>({
  name: 'get_files',
  description:
    "List files. Three modes: (a) account-scoped — pass accountId to list every file attached anywhere under that account (conversations, projects, deliverables, tasks, docs, account-direct); (b) cross-account — omit accountId (OWNER/BD only) to list across the whole org; (c) archive contents — pass parentAttachmentId of an archive to list its entries. Filter further with mimeType (substring, e.g. 'zip' or 'image/'), onlyTopLevel (hide archive children from a flat listing). Each file includes a presigned R2 downloadUrl (1h). Honest pagination via cursor + hasMore + totalCount. Use childCount > 0 to know an entry is itself an archive worth drilling into.",
  inputSchema,
  handler: async (input, ctx) => {
    const filters: Record<string, unknown>[] = [{ deletedAt: null }, importedAttachmentFilter(ctx)]

    if (input.accountId) {
      const account = await prisma.account.findFirst({
        where: {
          ...bdWhereClause(ctx.userId, ctx.role),
          id: input.accountId,
          deletedAt: null,
        },
        select: { id: true },
      })
      if (!account) return makeError('not_found', 'Account not found or access denied')
      filters.push({ OR: buildAccountSourceFilters({ id: input.accountId }, input.scope) })
    } else {
      if (ctx.role !== 'OWNER' && !isBdEquivalent(ctx.role)) {
        return makeError('invalid_input', 'accountId is required for your role')
      }
      // BD must stay inside their assigned scope even for cross-account queries.
      if (isBdEquivalent(ctx.role)) {
        filters.push({
          OR: buildAccountSourceFilters(bdWhereClause(ctx.userId, ctx.role), input.scope),
        })
      }
    }

    if (input.parentAttachmentId) {
      filters.push({ parentAttachmentId: input.parentAttachmentId })
    } else if (input.onlyTopLevel) {
      filters.push({ parentAttachmentId: null })
    }

    if (input.mimeType) {
      filters.push({ mimeType: { contains: input.mimeType, mode: 'insensitive' as const } })
    }

    const baseWhere: Record<string, unknown> = filters.length === 1 ? filters[0] : { AND: filters }

    const totalCount = await prisma.attachment.count({ where: baseWhere })

    let cursorWhere: Record<string, unknown> = {}
    if (input.cursor) {
      const decoded = decodeCursor(input.cursor)
      if (!decoded) {
        return makeError('invalid_cursor', 'Invalid cursor format')
      }
      cursorWhere = keysetWhere('createdAt', decoded)
    }

    const attachments = await prisma.attachment.findMany({
      where: { ...baseWhere, ...cursorWhere },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: input.limit + 1,
      select: {
        id: true,
        fileName: true,
        fileType: true,
        fileSize: true,
        mimeType: true,
        storageUrl: true,
        storageKey: true,
        createdAt: true,
        uploadedById: true,
        uploadedBy: { select: { id: true, firstName: true, lastName: true } },
        accountId: true,
        projectId: true,
        deliverableId: true,
        messageId: true,
        taskId: true,
        docId: true,
        parentAttachmentId: true,
        _count: { select: { archiveChildren: { where: { deletedAt: null } } } },
        message: {
          select: {
            conversationId: true,
            conversation: { select: { title: true, accountHandle: true } },
          },
        },
        project: { select: { id: true, name: true } },
        deliverable: { select: { id: true, name: true } },
        task: { select: { id: true, title: true } },
        doc: { select: { id: true, title: true } },
        extraction: true,
      },
    })

    const {
      items: pageAttachments,
      hasMore,
      nextCursor,
    } = paginateRows(attachments, input.limit, (a: (typeof attachments)[number]) => ({
      createdAt: a.createdAt.toISOString(),
      id: a.id,
    }))

    // Generate presigned R2 URLs. Note: Attachment.storageUrl in the schema
    // is NOT an HTTP URL — it's a duplicate of storageKey (an R2 object key).
    // Always presign; never trust storageUrl as a download link.
    const items: FileItem[] = await Promise.all(
      pageAttachments.map(async (a: any) => {
        const downloadUrl = await presignAttachmentUrl(a.storageKey, a.fileName, a.mimeType)

        // Derive source and sourceName. Priority is most-specific first:
        // message > task > doc > deliverable > project > account.
        let source: FileItem['source'] = 'account'
        let sourceId = a.accountId || ''
        let sourceName = 'Account'

        if (a.messageId && a.message?.conversationId) {
          source = 'conversation'
          sourceId = a.message.conversationId
          sourceName =
            a.message.conversation?.title ||
            a.message.conversation?.accountHandle ||
            'Unnamed conversation'
        } else if (a.taskId && a.task) {
          source = 'task'
          sourceId = a.task.id
          sourceName = a.task.title || 'Unnamed task'
        } else if (a.docId && a.doc) {
          source = 'doc'
          sourceId = a.doc.id
          sourceName = a.doc.title || 'Unnamed doc'
        } else if (a.deliverableId) {
          source = 'deliverable'
          sourceId = a.deliverableId
          sourceName = a.deliverable?.name || 'Unnamed deliverable'
        } else if (a.projectId) {
          source = 'project'
          sourceId = a.projectId
          sourceName = a.project?.name || 'Unnamed project'
        }

        const ext = a.extraction
        const manifest = (ext?.manifest ?? {}) as Record<string, unknown>
        const extractionStatus = ext?.status ?? 'NOT_QUEUED'
        const extractionManifest = {
          main: !!manifest.main,
          transcript: !!manifest.transcript,
          figureCount: Array.isArray(manifest.figures) ? (manifest.figures as unknown[]).length : 0,
          frameCount: Array.isArray(manifest.frames) ? (manifest.frames as unknown[]).length : 0,
        }
        const detectedLang = ext?.detectedLang ?? null

        return {
          id: a.id,
          appUrl: agencyOsEntityUrl({ type: 'file', id: a.id }),
          fileName: a.fileName,
          fileType: a.fileType,
          sizeBytes: a.fileSize,
          mimeType: a.mimeType,
          source,
          sourceId,
          sourceName,
          uploadedAt: a.createdAt.toISOString(),
          uploadedBy: {
            id: a.uploadedById,
            name: `${a.uploadedBy.firstName} ${a.uploadedBy.lastName}`.trim(),
          },
          downloadUrl,
          extractionStatus,
          extractionManifest,
          detectedLang,
          parentAttachmentId: a.parentAttachmentId ?? null,
          childCount: a._count?.archiveChildren ?? 0,
        }
      }),
    )

    return makeOk({
      items,
      totalCount,
      hasMore,
      nextCursor,
    })
  },
})
