import { prisma } from '../../shared/lib/prisma'
import { docInclude, formatDoc } from './docs.access.service'

export async function listAccessibleDocs(params: {
  userId: string
  userRole: string
  tagId?: string
  tagIds?: string[]
  projectId?: string
  accountId?: string
  deliverableId?: string
  createdById?: string
  search?: string
  isPinned?: boolean
  createdByMe?: boolean
  sharedWithMe?: boolean
  take?: number
  skip?: number
  clientProjectIds?: readonly string[]
}) {
  const {
    userId,
    userRole,
    tagId,
    tagIds,
    projectId,
    accountId,
    deliverableId,
    createdById,
    search,
    isPinned,
    createdByMe,
    sharedWithMe,
    take = 50,
    skip = 0,
    clientProjectIds,
  } = params

  if (userRole === 'CLIENT') {
    const scopedIds = [...(clientProjectIds ?? [])]
    const effectiveProjectIds = projectId && scopedIds.includes(projectId) ? [projectId] : scopedIds
    if (effectiveProjectIds.length === 0) return { docs: [], total: 0 }

    const conditions: Record<string, unknown>[] = [
      { deletedAt: null },
      { parentId: null },
      { projectId: { in: effectiveProjectIds } },
    ]
    if (tagId) conditions.push({ tags: { some: { tagId } } })
    if (tagIds && tagIds.length > 0) conditions.push({ tags: { some: { tagId: { in: tagIds } } } })
    if (deliverableId) conditions.push({ deliverableId })
    if (createdById) conditions.push({ createdById })
    if (isPinned !== undefined) conditions.push({ isPinned })
    if (createdByMe) conditions.push({ createdById: userId })
    if (search) conditions.push({ OR: [{ title: { contains: search, mode: 'insensitive' } }] })

    const [docs, total] = await Promise.all([
      prisma.doc.findMany({
        where: { AND: conditions },
        include: {
          ...docInclude,
          _count: { select: { children: { where: { deletedAt: null } } } },
        },
        orderBy: [{ isPinned: 'desc' }, { updatedAt: 'desc' }],
        take,
        skip,
      }),
      prisma.doc.count({ where: { AND: conditions } }),
    ])
    return { docs: docs.map(formatDoc), total }
  }

  if (userRole === 'OWNER') {
    const conditions: Record<string, unknown>[] = [{ deletedAt: null }, { parentId: null }]
    if (tagId) conditions.push({ tags: { some: { tagId } } })
    if (tagIds && tagIds.length > 0) conditions.push({ tags: { some: { tagId: { in: tagIds } } } })
    if (projectId) conditions.push({ projectId })
    if (accountId) conditions.push({ accountId })
    if (deliverableId) conditions.push({ deliverableId })
    if (createdById) conditions.push({ createdById })
    if (isPinned !== undefined) conditions.push({ isPinned })
    if (createdByMe) conditions.push({ createdById: userId })
    if (sharedWithMe) {
      const sharedIds = await prisma.docShare.findMany({
        where: { userId },
        select: { docId: true },
      })
      conditions.push({ id: { in: sharedIds.map((s: { docId: string }) => s.docId) } })
    }
    if (search) {
      conditions.push({
        OR: [{ title: { contains: search, mode: 'insensitive' } }],
      })
    }
    const [docs, total] = await Promise.all([
      prisma.doc.findMany({
        where: { AND: conditions },
        include: {
          ...docInclude,
          _count: { select: { children: { where: { deletedAt: null } } } },
        },
        orderBy: [{ isPinned: 'desc' }, { updatedAt: 'desc' }],
        take,
        skip,
      }),
      prisma.doc.count({ where: { AND: conditions } }),
    ])
    return { docs: docs.map(formatDoc), total }
  }

  const sharedDocIds = await prisma.docShare.findMany({
    where: { userId },
    select: { docId: true },
  })

  const sharedTagIds = await prisma.docTagShare.findMany({
    where: { userId },
    select: { tagId: true },
  })
  const tagSharedDocIds =
    sharedTagIds.length > 0
      ? await prisma.docTagAssignment.findMany({
          where: { tagId: { in: sharedTagIds.map((s: { tagId: string }) => s.tagId) } },
          select: { docId: true },
        })
      : []

  const accessibleDocIds = [
    ...new Set([
      ...sharedDocIds.map((s: { docId: string }) => s.docId),
      ...tagSharedDocIds.map((s: { docId: string }) => s.docId),
    ]),
  ]

  const conditions: Record<string, unknown>[] = [
    sharedWithMe
      ? { id: { in: accessibleDocIds } }
      : { OR: [{ createdById: userId }, { id: { in: accessibleDocIds } }] },
    { deletedAt: null },
    { parentId: null },
  ]

  if (tagId) conditions.push({ tags: { some: { tagId } } })
  if (tagIds && tagIds.length > 0) conditions.push({ tags: { some: { tagId: { in: tagIds } } } })
  if (projectId) conditions.push({ projectId })
  if (accountId) conditions.push({ accountId })
  if (deliverableId) conditions.push({ deliverableId })
  if (createdById) conditions.push({ createdById })
  if (isPinned !== undefined) conditions.push({ isPinned })
  if (createdByMe) conditions.push({ createdById: userId })
  if (search) {
    conditions.push({
      OR: [{ title: { contains: search, mode: 'insensitive' } }],
    })
  }

  const [docs, total] = await Promise.all([
    prisma.doc.findMany({
      where: { AND: conditions },
      include: { ...docInclude, _count: { select: { children: { where: { deletedAt: null } } } } },
      orderBy: [{ isPinned: 'desc' }, { updatedAt: 'desc' }],
      take,
      skip,
    }),
    prisma.doc.count({ where: { AND: conditions } }),
  ])

  return { docs: docs.map(formatDoc), total }
}
