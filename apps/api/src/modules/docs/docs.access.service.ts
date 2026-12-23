import { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { USER_PUBLIC_SELECT } from '../../shared/lib/prisma-selects'

const MAX_INHERIT_DEPTH = 4

export const docInclude = {
  createdBy: { select: USER_PUBLIC_SELECT },
  lastEditedBy: { select: USER_PUBLIC_SELECT },
  project: { select: { id: true, name: true } },
  account: { select: { id: true, name: true } },
  deliverable: { select: { id: true, name: true } },
  tags: { include: { tag: true } },
  shares: { include: { user: { select: USER_PUBLIC_SELECT } } },
  views: {
    include: { user: { select: USER_PUBLIC_SELECT } },
    orderBy: { viewedAt: 'desc' as const },
    take: 10,
  },
} satisfies Prisma.DocInclude

type DocWithIncludes = Prisma.DocGetPayload<{ include: typeof docInclude }>

export type Permission = 'VIEW' | 'EDIT' | 'CREATOR'

type ChainRow = { id: string; createdById: string; inheritsSharing: boolean; depth: number }
type RawChainRow = ChainRow & { rootId: string }

// One CTE for all roots so getDocChildren avoids an N+1.
async function fetchInheritanceChains(rootIds: string[]): Promise<Map<string, ChainRow[]>> {
  const chainsByRoot = new Map<string, ChainRow[]>()
  if (rootIds.length === 0) return chainsByRoot

  const rawChain = (await prisma.$queryRaw(Prisma.sql`
    WITH RECURSIVE chain AS (
      SELECT id, "parentId", "createdById", "inheritsSharing", 0 AS depth, id AS "rootId"
      FROM "docs"
      WHERE id IN (${Prisma.join(rootIds)}) AND "deletedAt" IS NULL
      UNION ALL
      SELECT d.id, d."parentId", d."createdById", d."inheritsSharing", c.depth + 1, c."rootId"
      FROM "docs" d
      INNER JOIN chain c ON d.id = c."parentId"
      WHERE c."inheritsSharing" = true
        AND c.depth < ${MAX_INHERIT_DEPTH}
        AND d."deletedAt" IS NULL
    )
    SELECT id, "createdById", "inheritsSharing", depth, "rootId" FROM chain ORDER BY "rootId", depth ASC
  `)) as RawChainRow[]

  for (const r of rawChain) {
    const row: ChainRow = {
      id: r.id,
      createdById: r.createdById,
      inheritsSharing: r.inheritsSharing,
      depth: Number(r.depth),
    }
    const existing = chainsByRoot.get(r.rootId)
    if (existing) existing.push(row)
    else chainsByRoot.set(r.rootId, [row])
  }
  return chainsByRoot
}

// Resolves access for every root in one batched pass; same result as canAccessDoc per root.
async function resolveAccessForChains(
  userId: string,
  chainsByRoot: Map<string, ChainRow[]>,
): Promise<Map<string, { allowed: boolean; permission: Permission }>> {
  const results = new Map<string, { allowed: boolean; permission: Permission }>()
  const pendingRoots: string[] = []
  const allDocIds = new Set<string>()

  for (const [rootId, chain] of chainsByRoot) {
    if (chain.length === 0) {
      results.set(rootId, { allowed: false, permission: 'VIEW' })
      continue
    }
    if (chain[0].createdById === userId) {
      results.set(rootId, { allowed: true, permission: 'CREATOR' })
      continue
    }
    pendingRoots.push(rootId)
    for (const r of chain) allDocIds.add(r.id)
  }

  if (pendingRoots.length === 0) return results

  const docIds = [...allDocIds]

  const [directShares, tagAssignments] = await Promise.all([
    prisma.docShare.findMany({
      where: { docId: { in: docIds }, userId },
      select: { docId: true, permission: true },
    }),
    prisma.docTagAssignment.findMany({
      where: { docId: { in: docIds } },
      select: { docId: true, tagId: true },
    }),
  ])

  const tagShares =
    tagAssignments.length > 0
      ? await prisma.docTagShare.findMany({
          where: { tagId: { in: tagAssignments.map((a: { tagId: string }) => a.tagId) }, userId },
          select: { tagId: true, permission: true },
        })
      : ([] as { tagId: string; permission: string }[])

  const directShareByDocId = new Map<string, string>(
    directShares.map((s: { docId: string; permission: string }) => [s.docId, s.permission]),
  )
  const tagShareByTagId = new Map<string, string>(
    tagShares.map((s: { tagId: string; permission: string }) => [s.tagId, s.permission]),
  )
  const docIdToTagPermission = new Map<string, string>()
  for (const ta of tagAssignments) {
    const permission = tagShareByTagId.get(ta.tagId)
    if (permission) {
      const existing = docIdToTagPermission.get(ta.docId)
      if (!existing || (existing !== 'EDIT' && permission === 'EDIT')) {
        docIdToTagPermission.set(ta.docId, permission)
      }
    }
  }

  for (const rootId of pendingRoots) {
    const chain = chainsByRoot.get(rootId)!
    // Sort candidates by depth ASC, highest permission first, so a direct EDIT share beats an ancestor VIEW.
    const candidates: { depth: number; permission: Permission }[] = []
    for (const r of chain) {
      const directPerm = directShareByDocId.get(r.id)
      if (directPerm) candidates.push({ depth: r.depth, permission: directPerm as Permission })
      const tagPerm = docIdToTagPermission.get(r.id)
      if (tagPerm) candidates.push({ depth: r.depth, permission: tagPerm as Permission })
    }

    if (candidates.length === 0) {
      results.set(rootId, { allowed: false, permission: 'VIEW' })
      continue
    }

    candidates.sort((a, b) => {
      if (a.depth !== b.depth) return a.depth - b.depth
      return permissionRank(b.permission) - permissionRank(a.permission)
    })
    results.set(rootId, { allowed: true, permission: candidates[0].permission })
  }

  return results
}

export async function canAccessDoc(
  userId: string,
  docId: string,
  userRole: string,
  clientProjectIds?: readonly string[],
): Promise<{ allowed: boolean; permission: Permission }> {
  if (userRole === 'OWNER') return { allowed: true, permission: 'CREATOR' }

  if (userRole === 'CLIENT') {
    if (!clientProjectIds || clientProjectIds.length === 0) {
      return { allowed: false, permission: 'VIEW' }
    }
    const doc = await prisma.doc.findFirst({
      where: { id: docId, deletedAt: null },
      select: { projectId: true, createdById: true },
    })
    if (!doc || !doc.projectId || !clientProjectIds.includes(doc.projectId)) {
      return { allowed: false, permission: 'VIEW' }
    }
    const permission: Permission = doc.createdById === userId ? 'CREATOR' : 'EDIT'
    return { allowed: true, permission }
  }

  const chainsByRoot = await fetchInheritanceChains([docId])
  const results = await resolveAccessForChains(userId, chainsByRoot)
  return results.get(docId) ?? { allowed: false, permission: 'VIEW' }
}

export async function filterAccessibleDocIds(
  userId: string,
  docIds: string[],
  userRole: string,
): Promise<Set<string>> {
  if (userRole === 'OWNER') return new Set(docIds)
  if (userRole === 'CLIENT' || docIds.length === 0) return new Set()
  const results = await resolveAccessForChains(userId, await fetchInheritanceChains(docIds))
  return new Set(docIds.filter((id) => results.get(id)?.allowed))
}

function permissionRank(p: Permission): number {
  switch (p) {
    case 'CREATOR':
      return 3
    case 'EDIT':
      return 2
    case 'VIEW':
      return 1
  }
}

export async function getDocChildren(
  docId: string,
  userId: string,
  userRole: string,
  clientProjectIds?: readonly string[],
) {
  const children = await prisma.doc.findMany({
    where: { parentId: docId, deletedAt: null },
    include: {
      ...docInclude,
      _count: { select: { children: { where: { deletedAt: null } } } },
    },
    orderBy: [{ isPinned: 'desc' }, { order: 'asc' }, { createdAt: 'asc' }],
  })

  if (userRole === 'OWNER') return children.map(formatDoc)

  if (userRole === 'CLIENT') {
    const ids = clientProjectIds ?? []
    return children
      .filter((c: { projectId: string | null }) => c.projectId && ids.includes(c.projectId))
      .map(formatDoc)
  }

  if (children.length === 0) return []

  // Batched canAccessDoc for a set of children without an N+1.
  const chainsByRoot = await fetchInheritanceChains(children.map((c: { id: string }) => c.id))
  const results = await resolveAccessForChains(userId, chainsByRoot)
  const accessible = children.filter((c: { id: string }) => results.get(c.id)?.allowed)

  return accessible.map(formatDoc)
}

export function formatDoc(doc: DocWithIncludes & { _count?: { children?: number } }) {
  const { tags, _count, ...rest } = doc
  return {
    ...rest,
    tags: tags?.map((ta) => ({
      id: ta.tag.id,
      name: ta.tag.name,
      color: ta.tag.color,
      createdById: ta.tag.createdById,
    })),
    ...(_count?.children !== undefined ? { childCount: _count.children } : {}),
  }
}
