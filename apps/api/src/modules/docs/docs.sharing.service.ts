import { prisma } from '../../shared/lib/prisma'
import { type Prisma, FileType } from '@prisma/client'
import bcrypt from 'bcrypt'
import crypto from 'crypto'
import { getPresignedUrl } from '../../shared/lib/storage'
import { logger } from '../../shared/lib/logger'

// Matches a whole <img> tag; attributes are parsed with matchAll to handle quoting, reordering and existing src.
const IMG_TAG_RE = /<img\b([^>]*)\/?>/gi
const ATTR_RE = /([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g

function parseAttrs(blob: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const m of blob.matchAll(ATTR_RE)) {
    out[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? ''
  }
  return out
}

function escapeAttr(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
}

// Swaps data-attachment-id for a presigned src; restricted to attachments of `docId` so editors can't leak other files.
async function resolveAttachmentImages(html: string, docId: string): Promise<string> {
  const ids = new Set<string>()
  for (const tag of html.matchAll(IMG_TAG_RE)) {
    const id = parseAttrs(tag[1])['data-attachment-id']
    if (id) ids.add(id)
  }
  if (ids.size === 0) return html

  const attachmentSelect = {
    id: true,
    storageKey: true,
    storageUrl: true,
    mimeType: true,
  } as const
  type AttachmentRow = Prisma.AttachmentGetPayload<{ select: typeof attachmentSelect }>
  const attachments = await prisma.attachment.findMany({
    where: { id: { in: Array.from(ids) }, docId, deletedAt: null, fileType: FileType.IMAGE },
    select: attachmentSelect,
  })
  const urlById = new Map<string, string>()
  await Promise.all(
    attachments.map(async (att: AttachmentRow) => {
      if (!att.storageUrl) return
      try {
        const url = await getPresignedUrl(att.storageKey, att.mimeType)
        urlById.set(att.id, url)
      } catch (err) {
        logger.warn({ err, attachmentId: att.id }, 'Failed to presign public attachment')
      }
    }),
  )

  return html.replace(IMG_TAG_RE, (full, blob: string) => {
    const attrs = parseAttrs(blob)
    const id = attrs['data-attachment-id']
    if (!id) return full
    const url = urlById.get(id)
    if (!url) return full
    attrs.src = url
    const rendered = Object.entries(attrs)
      .map(([k, v]) => `${k}="${escapeAttr(v)}"`)
      .join(' ')
    return `<img ${rendered}>`
  })
}

export async function deleteDoc(docId: string) {
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    // Collect the root and all non-deleted descendants in one query.
    const rows = await tx.$queryRaw<{ id: string }[]>`
      WITH RECURSIVE descendants AS (
        SELECT id FROM "docs" WHERE id = ${docId} AND "deletedAt" IS NULL
        UNION ALL
        SELECT d.id FROM "docs" d
        INNER JOIN descendants ON d."parentId" = descendants.id
        WHERE d."deletedAt" IS NULL
      )
      SELECT id FROM descendants
    `
    const ids = rows.map((r) => r.id)
    if (ids.length === 0) return { count: 0 }
    const result = await tx.doc.updateMany({
      where: { id: { in: ids } },
      data: { deletedAt: new Date() },
    })
    return { count: result.count }
  })
}

export async function shareDoc(
  docId: string,
  users: { userId: string; permission: 'VIEW' | 'EDIT' }[],
) {
  const ops = users.map((u) =>
    prisma.docShare.upsert({
      where: { docId_userId: { docId, userId: u.userId } },
      update: { permission: u.permission },
      create: { docId, userId: u.userId, permission: u.permission },
    }),
  )
  await prisma.$transaction(ops)
}

export async function updateShare(docId: string, userId: string, permission: 'VIEW' | 'EDIT') {
  await prisma.docShare.update({
    where: { docId_userId: { docId, userId } },
    data: { permission },
  })
}

export async function removeShare(docId: string, userId: string) {
  await prisma.docShare.delete({
    where: { docId_userId: { docId, userId } },
  })
}

export async function enablePublicLink(docId: string, password?: string) {
  const existing = await prisma.doc.findUnique({
    where: { id: docId },
    select: { publicSlug: true },
  })

  const data: { isPublic: boolean; publicSlug: string; publicPasswordHash: string | null } = {
    isPublic: true,
    publicSlug: existing?.publicSlug || crypto.randomBytes(8).toString('hex'),
    publicPasswordHash: null,
  }
  if (password) data.publicPasswordHash = await bcrypt.hash(password, 12)

  const doc = await prisma.doc.update({ where: { id: docId }, data })
  return { slug: doc.publicSlug }
}

export async function disablePublicLink(docId: string) {
  await prisma.doc.update({
    where: { id: docId },
    data: { isPublic: false, publicSlug: null, publicPasswordHash: null },
  })
}

export async function getPublicDoc(slug: string, password?: string) {
  const doc = await prisma.doc.findFirst({
    where: { publicSlug: slug, isPublic: true, deletedAt: null },
    select: {
      id: true,
      title: true,
      content: true,
      publicPasswordHash: true,
      updatedAt: true,
    },
  })
  if (!doc) return { error: 'NOT_FOUND' as const }

  if (doc.publicPasswordHash) {
    if (!password) return { error: 'PASSWORD_REQUIRED' as const }
    const valid = await bcrypt.compare(password, doc.publicPasswordHash)
    if (!valid) return { error: 'INVALID_PASSWORD' as const }
  }

  const { publicPasswordHash: _, ...rest } = doc
  rest.content = await resolveAttachmentImages(rest.content, rest.id)

  const children = await prisma.doc.findMany({
    where: { parentId: doc.id, isPublic: true, deletedAt: null },
    select: { id: true, title: true, publicSlug: true },
  })
  return { data: { ...rest, children } }
}
