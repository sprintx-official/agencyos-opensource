import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { prisma } from '../../../shared/lib/prisma'
import { canAccessDoc } from '../../docs/docs.access.service'
import { paragraphChunk } from '../lib/chunking'
import { agencyOsEntityUrl } from '../lib/app-url'

const inputSchema = z.object({
  docId: z.string().uuid(),
  chunk: z.number().int().min(1).default(1),
})

type Input = z.infer<typeof inputSchema>

interface AncestorEntry {
  id: string
  title: string
}

interface Output {
  doc: {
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
    ancestors: AncestorEntry[]
    childCount: number
  }
  chunk: number
  totalChunks: number
  hasMore: boolean
  content: string
  charRange: [number, number]
}

const MAX_ANCESTOR_HOPS = 5

async function walkAncestors(parentId: string | null): Promise<AncestorEntry[]> {
  const out: AncestorEntry[] = []
  let cursor = parentId
  let hops = 0
  while (cursor && hops < MAX_ANCESTOR_HOPS) {
    const parent: { id: string; title: string; parentId: string | null } | null =
      await prisma.doc.findUnique({
        where: { id: cursor },
        select: { id: true, title: true, parentId: true },
      })
    if (!parent) break
    out.unshift({ id: parent.id, title: parent.title })
    cursor = parent.parentId
    hops += 1
  }
  return out
}

export const getDocTool = defineTool<Input, Output>({
  name: 'get_doc',
  description:
    "Fetch a doc's full content. If contentChunks > 1 (from get_docs), call this multiple times — once per chunk — to get the full body.",
  inputSchema,
  handler: async (input, ctx) => {
    const access = await canAccessDoc(ctx.userId, input.docId, ctx.role)
    if (!access.allowed) {
      return makeError('not_found', 'Doc not found or access denied')
    }

    const doc = await prisma.doc.findFirst({
      where: { id: input.docId, deletedAt: null },
      include: {
        lastEditedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    })
    if (!doc) {
      return makeError('not_found', 'Doc not found')
    }

    const chunks = paragraphChunk(doc.content)
    const totalChunks = chunks.length

    if (input.chunk > Math.max(totalChunks, 1)) {
      return makeError('chunk_out_of_range', `Chunk ${input.chunk} > ${totalChunks}`)
    }

    const text = chunks.length === 0 ? '' : (chunks[input.chunk - 1] ?? '')
    const start = chunks.slice(0, input.chunk - 1).reduce((acc, c) => acc + c.length, 0)
    const charRange: [number, number] = [start, start + text.length]

    const [ancestors, childCount] = await Promise.all([
      walkAncestors(doc.parentId),
      prisma.doc.count({ where: { parentId: doc.id, deletedAt: null } }),
    ])

    let scope: 'account' | 'project' | 'deliverable' = 'account'
    let scopeId = doc.accountId ?? ''
    let scopeName = 'Account'
    if (doc.deliverableId) {
      scope = 'deliverable'
      scopeId = doc.deliverableId
      const d = await prisma.deliverable.findUnique({
        where: { id: doc.deliverableId },
        select: { name: true },
      })
      scopeName = d?.name ?? 'Deliverable'
    } else if (doc.projectId) {
      scope = 'project'
      scopeId = doc.projectId
      const p = await prisma.project.findUnique({
        where: { id: doc.projectId },
        select: { name: true },
      })
      scopeName = p?.name ?? 'Project'
    } else if (doc.accountId) {
      const a = await prisma.account.findUnique({
        where: { id: doc.accountId },
        select: { name: true },
      })
      scopeName = a?.name ?? 'Account'
    }

    return makeOk({
      doc: {
        id: doc.id,
        appUrl: agencyOsEntityUrl({ type: 'doc', id: doc.id }),
        title: doc.title,
        parentId: doc.parentId,
        scope,
        scopeId,
        scopeName,
        contentSize: doc.content.length,
        contentChunks: totalChunks,
        isPinned: doc.isPinned,
        isPublic: doc.isPublic,
        lastEditedAt: doc.updatedAt.toISOString(),
        lastEditedBy: {
          id: doc.lastEditedBy.id,
          name: `${doc.lastEditedBy.firstName} ${doc.lastEditedBy.lastName}`.trim(),
        },
        ancestors,
        childCount,
      },
      chunk: input.chunk,
      totalChunks,
      hasMore: input.chunk < totalChunks,
      content: text,
      charRange,
    })
  },
})
