import type { Prisma } from '@prisma/client'
import { prisma } from '../../shared/lib/prisma'
import { touchAccountActivity } from '../accounts/account-activity.service'
import { getDocDepth, MAX_DEPTH } from './docs.tree.service'
import { docInclude, formatDoc } from './docs.access.service'
import { tiptapToText } from './tiptap-to-text'
import { nudgeIfProject } from '../project-chat/context-nudge.service'
import {
  appendCollaborativeDocumentBodyFromRest,
  replaceCollaborativeDocumentBodyFromRest,
} from './document-collaboration-document.service'
import {
  normalizeVersionSnapshot,
  versionSnapshotHash,
} from '../version-history/version-history-content'
import { markVersionHistoryChanged } from '../version-history/version-history-runtime'

export { canAccessDoc, getDocChildren } from './docs.access.service'
export { listAccessibleDocs } from './docs.access-list.service'
export { getDocBreadcrumbs } from './docs.tree.service'

export async function getDoc(docId: string) {
  const doc = await prisma.doc.findFirst({
    where: { id: docId, deletedAt: null },
    include: docInclude,
  })
  return doc ? formatDoc(doc) : null
}

// Atomic read-then-write so two concurrent appends don't clobber each other.
export async function appendDocContent(userId: string, docId: string, htmlSuffix: string) {
  const collaborationHandled = await appendCollaborativeDocumentBodyFromRest({
    docId,
    actorId: userId,
    htmlSuffix,
  })
  if (collaborationHandled) {
    await markVersionHistoryChanged({
      subject: { kind: 'DOCUMENT', id: docId },
      actorId: userId,
      trigger: 'API',
    })
    const updated = await prisma.doc.findUnique({
      where: { id: docId, deletedAt: null },
      select: { id: true, updatedAt: true },
    })
    if (!updated) throw new Error('DOC_NOT_FOUND')
    return updated
  }

  return prisma.$transaction(
    async (tx: Prisma.TransactionClient) => {
      const existing = await tx.doc.findUnique({
        where: { id: docId, deletedAt: null },
        select: { content: true },
      })
      if (!existing) throw new Error('DOC_NOT_FOUND')
      const combined = `${existing.content ?? ''}${htmlSuffix}`
      return tx.doc.update({
        where: { id: docId },
        data: {
          content: combined,
          searchText: tiptapToText(combined),
          lastEditedById: userId,
        },
        select: { id: true, updatedAt: true },
      })
    },
    { isolationLevel: 'Serializable' },
  )
}

export async function recordView(docId: string, userId: string) {
  await prisma.docView.upsert({
    where: { docId_userId: { docId, userId } },
    update: { viewedAt: new Date() },
    create: { docId, userId },
  })
}

export async function createDoc(
  userId: string,
  data: {
    title: string
    content?: string
    projectId?: string | null
    accountId?: string | null
    deliverableId?: string | null
    isPinned?: boolean
    tagIds?: string[]
    shareWith?: { userId: string; permission: 'VIEW' | 'EDIT' }[]
    parentId?: string | null
  },
) {
  const initialSnapshot = normalizeVersionSnapshot(
    { kind: 'DOCUMENT', id: 'new' },
    { title: data.title, content: data.content ?? '' },
  )
  if (data.isPinned) {
    const scopeWhere: Record<string, unknown> = { isPinned: true, deletedAt: null }
    if (data.projectId) scopeWhere.projectId = data.projectId
    else if (data.accountId) scopeWhere.accountId = data.accountId
    else if (data.deliverableId) scopeWhere.deliverableId = data.deliverableId
    else scopeWhere.createdById = userId
    const pinnedCount = await prisma.doc.count({ where: scopeWhere })
    if (pinnedCount >= 5) {
      throw new Error('MAX_PINNED')
    }
  }

  let inheritedLinks: {
    projectId: string | null
    accountId: string | null
    deliverableId: string | null
  } | null = null

  if (data.parentId) {
    const parent = await prisma.doc.findFirst({
      where: { id: data.parentId, deletedAt: null },
    })
    if (!parent) throw new Error('PARENT_NOT_FOUND')
    const parentDepth = await getDocDepth(data.parentId)
    if (parentDepth >= MAX_DEPTH) throw new Error('MAX_DEPTH')
    inheritedLinks = {
      projectId: parent.projectId,
      accountId: parent.accountId,
      deliverableId: parent.deliverableId,
    }
  }

  let accountId = data.accountId ?? null
  if (inheritedLinks) {
    accountId = inheritedLinks.accountId
  } else if (data.projectId && data.accountId === undefined) {
    const project = await prisma.project.findUnique({
      where: { id: data.projectId },
      select: { accountId: true },
    })
    if (!project) throw new Error('PROJECT_NOT_FOUND')
    accountId = project.accountId
  }

  const doc = await prisma.doc.create({
    data: {
      title: data.title,
      content: data.content || '',
      // Mirror the Tiptap content as plain text so FTS doesn't index
      // structural JSON keys ('type', 'attrs', etc.).
      searchText: tiptapToText(data.content),
      createdById: userId,
      lastEditedById: userId,
      parentId: data.parentId || null,
      projectId: inheritedLinks?.projectId ?? data.projectId ?? null,
      accountId,
      deliverableId: inheritedLinks?.deliverableId ?? data.deliverableId ?? null,
      isPinned: data.isPinned || false,
      richTextRevisions: {
        create: {
          title: initialSnapshot.title,
          content: initialSnapshot.content,
          contentHash: versionSnapshotHash(initialSnapshot),
          trigger: 'BASELINE',
          primaryEditorId: userId,
          contributors: { create: [{ userId }] },
        },
      },
      ...(data.tagIds && data.tagIds.length > 0
        ? { tags: { create: data.tagIds.map((tagId) => ({ tagId })) } }
        : {}),
      ...(data.shareWith && data.shareWith.length > 0
        ? {
            shares: {
              create: data.shareWith.map((s) => ({
                userId: s.userId,
                permission: s.permission,
              })),
            },
          }
        : {}),
    },
    include: docInclude,
  })

  nudgeIfProject(doc.projectId, 'doc', userId)

  if (data.parentId) {
    const parentShares = await prisma.docShare.findMany({
      where: { docId: data.parentId },
    })
    if (parentShares.length > 0) {
      await prisma.docShare.createMany({
        data: parentShares.map((s: { userId: string; permission: any }) => ({
          docId: doc.id,
          userId: s.userId,
          permission: s.permission,
        })),
        skipDuplicates: true,
      })
    }
    const refreshed = await prisma.doc.findFirst({
      where: { id: doc.id },
      include: docInclude,
    })
    await touchAccountActivity(doc.accountId)
    return refreshed ? formatDoc(refreshed) : formatDoc(doc)
  }

  await touchAccountActivity(doc.accountId)

  return formatDoc(doc)
}

export async function updateDoc(
  userId: string,
  docId: string,
  data: {
    title?: string
    content?: string
    projectId?: string | null
    accountId?: string | null
    deliverableId?: string | null
    isPinned?: boolean
    inheritsSharing?: boolean
  },
) {
  const collaborationHandled =
    data.content !== undefined
      ? await replaceCollaborativeDocumentBodyFromRest({
          docId,
          actorId: userId,
          html: data.content,
        })
      : false
  const hasMetadataUpdate = Object.entries(data).some(
    ([field, value]) => field !== 'content' && value !== undefined,
  )
  if (collaborationHandled && !hasMetadataUpdate) {
    await markVersionHistoryChanged({
      subject: { kind: 'DOCUMENT', id: docId },
      actorId: userId,
      trigger: 'API',
    })
    const doc = await getDoc(docId)
    if (!doc) throw new Error('DOC_NOT_FOUND')
    return doc
  }

  const updateData: Record<string, unknown> = { lastEditedById: userId }
  const linkUpdate: { projectId?: string | null; accountId?: string | null } = {}
  const isLinkChange = data.projectId !== undefined || data.accountId !== undefined
  if (isLinkChange) {
    const existing = await prisma.doc.findUnique({
      where: { id: docId },
      select: { parentId: true },
    })
    if (existing?.parentId) throw new Error('CANNOT_LINK_SUBPAGE')
  }
  if (data.title !== undefined) updateData.title = data.title
  if (data.content !== undefined && !collaborationHandled) {
    updateData.content = data.content
    updateData.searchText = tiptapToText(data.content)
  }
  // Project implies client: when projectId is set, derive accountId from the project.
  // When projectId is cleared, clear accountId too (unless caller passed an explicit accountId).
  if (data.projectId !== undefined) {
    updateData.projectId = data.projectId
    linkUpdate.projectId = data.projectId
    if (data.projectId === null) {
      if (data.accountId === undefined) {
        updateData.accountId = null
        linkUpdate.accountId = null
      }
    } else {
      const project = await prisma.project.findUnique({
        where: { id: data.projectId },
        select: { accountId: true },
      })
      if (!project) throw new Error('PROJECT_NOT_FOUND')
      updateData.accountId = project.accountId
      linkUpdate.accountId = project.accountId
    }
  }
  if (data.accountId !== undefined && data.projectId === undefined) {
    updateData.accountId = data.accountId
    linkUpdate.accountId = data.accountId
  }
  if (data.deliverableId !== undefined) updateData.deliverableId = data.deliverableId
  if (data.isPinned !== undefined) updateData.isPinned = data.isPinned
  if (data.inheritsSharing !== undefined) updateData.inheritsSharing = data.inheritsSharing

  if (data.isPinned === true) {
    const existing = await prisma.doc.findUnique({ where: { id: docId } })
    if (existing && !existing.isPinned) {
      const scopeWhere: Record<string, unknown> = { isPinned: true, deletedAt: null }
      if (existing.projectId) scopeWhere.projectId = existing.projectId
      else if (existing.accountId) scopeWhere.accountId = existing.accountId
      else if (existing.deliverableId) scopeWhere.deliverableId = existing.deliverableId
      else scopeWhere.createdById = existing.createdById
      const pinnedCount = await prisma.doc.count({ where: scopeWhere })
      if (pinnedCount >= 5) {
        throw new Error('MAX_PINNED')
      }
    }
  }

  const doc = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const updated = await tx.doc.update({
      where: { id: docId },
      data: updateData,
      include: docInclude,
    })

    if (isLinkChange) {
      // Resolve the full subtree in a single round-trip — Prisma has no native
      // recursive relation traversal, and an N+1 client-side walk would be expensive
      // for deep trees. Deliverable links are intentionally NOT cascaded here:
      // doc-level deliverable assignment is read-only in this feature (see design doc).
      const descendants = await tx.$queryRaw<{ id: string }[]>`
        WITH RECURSIVE descendants AS (
          SELECT id FROM "docs" WHERE "parentId" = ${docId} AND "deletedAt" IS NULL
          UNION ALL
          SELECT d.id FROM "docs" d
          JOIN descendants ON d."parentId" = descendants.id
          WHERE d."deletedAt" IS NULL
        )
        SELECT id FROM descendants
      `
      if (descendants.length > 0) {
        await tx.doc.updateMany({
          where: { id: { in: descendants.map((d: { id: string }) => d.id) } },
          data: linkUpdate,
        })
      }
    }

    if (data.inheritsSharing === true && updated.parentId) {
      await tx.docShare.deleteMany({ where: { docId } })
      const parentShares = await tx.docShare.findMany({
        where: { docId: updated.parentId },
      })
      if (parentShares.length > 0) {
        await tx.docShare.createMany({
          data: parentShares.map((s: { userId: string; permission: any }) => ({
            docId,
            userId: s.userId,
            permission: s.permission,
          })),
          skipDuplicates: true,
        })
      }
    }

    return updated
  })

  if (data.title !== undefined || data.content !== undefined) {
    await markVersionHistoryChanged({
      subject: { kind: 'DOCUMENT', id: docId },
      actorId: userId,
      trigger: data.content !== undefined ? 'API' : 'AUTO',
    })
  }

  if (data.inheritsSharing === true && doc.parentId) {
    const refreshed = await prisma.doc.findFirst({
      where: { id: docId },
      include: docInclude,
    })
    return refreshed ? formatDoc(refreshed) : formatDoc(doc)
  }

  return formatDoc(doc)
}

export {
  deleteDoc,
  shareDoc,
  updateShare,
  removeShare,
  enablePublicLink,
  disablePublicLink,
  getPublicDoc,
} from './docs.sharing.service'

export {
  listTags,
  createTag,
  updateTag,
  deleteTag,
  shareTag,
  removeTagShare,
  assignTag,
  removeTagFromDoc,
} from './docs.tags.service'
