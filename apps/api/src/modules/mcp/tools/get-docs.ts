import { type Prisma } from '@prisma/client'
import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { prisma } from '../../../shared/lib/prisma'
import { bdWhereClause } from '../../accounts/accounts.service'
import { canAccessDoc } from '../../docs/docs.access.service'
import { decodeCursor, paginateRows } from '../lib/pagination'
import { paragraphChunk } from '../lib/chunking'
import { agencyOsEntityUrl } from '../lib/app-url'
import { denyAccountScope, projectScopeWhere } from '../lib/project-workspace-access'

const docSelect = {
  id: true,
  title: true,
  parentId: true,
  content: true,
  accountId: true,
  projectId: true,
  deliverableId: true,
  isPinned: true,
  isPublic: true,
  updatedAt: true,
  lastEditedBy: { select: { id: true, firstName: true, lastName: true } },
} as const

type DocRow = Prisma.DocGetPayload<{ select: typeof docSelect }>

const inputSchema = z
  .object({
    accountId: z.string().uuid().optional(),
    projectId: z.string().uuid().optional(),
    deliverableId: z.string().uuid().optional(),
    includeNested: z.boolean().default(true),
    cursor: z.string().optional(),
    limit: z.number().int().min(1).max(200).default(50),
  })
  .refine((data) => {
    const count = [data.accountId, data.projectId, data.deliverableId].filter(Boolean).length
    return count === 1
  }, 'Exactly one of accountId, projectId, or deliverableId must be provided')

type Input = z.infer<typeof inputSchema>

interface DocSummaryItem {
  id: string
  appUrl: string
  title: string
  parentId: string | null
  scope: 'account' | 'project' | 'deliverable'
  scopeId: string
  scopeName: string
  contentSize: number
  contentChunks: number
  isPinned: boolean
  isPublic: boolean
  lastEditedAt: string
  lastEditedBy: { id: string; name: string }
}

type Output = {
  items: DocSummaryItem[]
  totalCount: number
  hasMore: boolean
  nextCursor: string | null
}

export const getDocsTool = defineTool<Input, Output>({
  name: 'get_docs',
  description:
    'List docs attached to an account, project, or deliverable. Provide exactly one of accountId/projectId/deliverableId. Access is checked per-doc — totalCount reflects only accessible docs. This tool never silently truncates. If hasMore is true, call again with cursor until it is false.',
  inputSchema,
  handler: async (input, ctx) => {
    const denied = denyAccountScope(ctx, input.accountId)
    if (denied) return denied
    if (input.accountId) {
      const account = await prisma.account.findFirst({
        where: {
          ...bdWhereClause(ctx.userId, ctx.role),
          id: input.accountId,
          deletedAt: null,
        },
        select: { id: true, name: true },
      })
      if (!account) {
        return makeError('not_found', 'Account not found or access denied')
      }
    } else if (input.projectId) {
      const project = await prisma.project.findFirst({
        where: {
          id: input.projectId,
          deletedAt: null,
          ...projectScopeWhere(ctx),
        },
        select: { id: true, name: true, accountId: true },
      })
      if (!project) {
        return makeError('not_found', 'Project not found or access denied')
      }
    } else if (input.deliverableId) {
      const deliverable = await prisma.deliverable.findFirst({
        where: {
          id: input.deliverableId,
          project: {
            deletedAt: null,
            ...projectScopeWhere(ctx),
          },
          deletedAt: null,
        },
        select: { id: true, name: true, projectId: true },
      })
      if (!deliverable) {
        return makeError('not_found', 'Deliverable not found or access denied')
      }
    }

    let where: Record<string, unknown> = { deletedAt: null }

    if (input.deliverableId) {
      where = { ...where, deliverableId: input.deliverableId }
    } else if (input.projectId) {
      if (input.includeNested) {
        where = {
          ...where,
          OR: [{ projectId: input.projectId }, { deliverable: { projectId: input.projectId } }],
        }
      } else {
        where = { ...where, projectId: input.projectId }
      }
    } else if (input.accountId) {
      if (input.includeNested) {
        where = {
          ...where,
          OR: [
            { accountId: input.accountId },
            { project: { accountId: input.accountId } },
            { deliverable: { project: { accountId: input.accountId } } },
          ],
        }
      } else {
        where = { ...where, accountId: input.accountId }
      }
    }

    // SQL count of docs in scope; may overestimate when per-doc canAccessDoc hides some.
    const totalCountBeforeAccessFilter = await prisma.doc.count({ where })

    let cursorWhere: Record<string, unknown> = {}
    if (input.cursor) {
      const decoded = decodeCursor(input.cursor)
      if (!decoded) {
        return makeError('invalid_cursor', 'Invalid cursor format')
      }
      const prevPinned = decoded.isPinned ?? false
      const prevUpdatedAt = new Date(decoded.createdAt)
      cursorWhere = {
        OR: [
          ...(prevPinned ? [{ isPinned: false }] : []),
          {
            isPinned: prevPinned,
            OR: [
              { updatedAt: { lt: prevUpdatedAt } },
              { updatedAt: prevUpdatedAt, id: { lt: decoded.id } },
            ],
          },
        ],
      }
    }

    const docs: DocRow[] = await prisma.doc.findMany({
      where: input.cursor ? { AND: [where, cursorWhere] } : where,
      orderBy: [{ isPinned: 'desc' }, { updatedAt: 'desc' }, { id: 'desc' }],
      take: input.limit + 1,
      select: docSelect,
    })

    const {
      items: pageDocs,
      hasMore,
      nextCursor,
    } = paginateRows(docs, input.limit, (d: (typeof docs)[number]) => ({
      createdAt: d.updatedAt.toISOString(),
      id: d.id,
      isPinned: d.isPinned,
    }))

    const scopeInfo = new Map<string, { name: string }>()
    const items: DocSummaryItem[] = []

    const accessResults = await Promise.all(
      pageDocs.map((doc) => canAccessDoc(ctx.userId, doc.id, ctx.role)),
    )

    for (let i = 0; i < pageDocs.length; i++) {
      const doc = pageDocs[i]
      if (!accessResults[i].allowed) continue

      let scope: 'account' | 'project' | 'deliverable' = 'account'
      let scopeId = doc.accountId || ''
      let scopeName = 'Account'

      if (doc.deliverableId) {
        scope = 'deliverable'
        scopeId = doc.deliverableId
        if (!scopeInfo.has(doc.deliverableId)) {
          const del = await prisma.deliverable.findUnique({
            where: { id: doc.deliverableId },
            select: { name: true },
          })
          scopeInfo.set(doc.deliverableId, { name: del?.name || 'Unnamed deliverable' })
        }
        scopeName = scopeInfo.get(doc.deliverableId)?.name || 'Unnamed deliverable'
      } else if (doc.projectId) {
        scope = 'project'
        scopeId = doc.projectId
        if (!scopeInfo.has(doc.projectId)) {
          const proj = await prisma.project.findUnique({
            where: { id: doc.projectId },
            select: { name: true },
          })
          scopeInfo.set(doc.projectId, { name: proj?.name || 'Unnamed project' })
        }
        scopeName = scopeInfo.get(doc.projectId)?.name || 'Unnamed project'
      } else if (doc.accountId) {
        scope = 'account'
        scopeId = doc.accountId
        if (!scopeInfo.has(doc.accountId)) {
          const acc = await prisma.account.findUnique({
            where: { id: doc.accountId },
            select: { name: true },
          })
          scopeInfo.set(doc.accountId, { name: acc?.name || 'Account' })
        }
        scopeName = scopeInfo.get(doc.accountId)?.name || 'Account'
      }

      items.push({
        id: doc.id,
        appUrl: agencyOsEntityUrl({ type: 'doc', id: doc.id }),
        title: doc.title,
        parentId: doc.parentId,
        scope,
        scopeId,
        scopeName,
        contentSize: doc.content.length,
        contentChunks: paragraphChunk(doc.content).length,
        isPinned: doc.isPinned,
        isPublic: doc.isPublic,
        lastEditedAt: doc.updatedAt.toISOString(),
        lastEditedBy: {
          id: doc.lastEditedBy.id,
          name: `${doc.lastEditedBy.firstName} ${doc.lastEditedBy.lastName}`.trim(),
        },
      })
    }

    const totalCount = totalCountBeforeAccessFilter

    return makeOk({
      items,
      totalCount,
      hasMore,
      nextCursor,
    })
  },
})
