// TODO(maintainer 2026-04-23): add background job to retry attachments with null storageUrl older than 1h
import type { Prisma } from '@prisma/client'
import { randomUUID } from 'node:crypto'
import { posix as posixPath } from 'node:path'
import { prisma } from '../../shared/lib/prisma'
import { uploadFile } from '../../shared/lib/storage'
import { logger } from '../../shared/lib/logger'
import { mapWithConcurrency } from '../../shared/lib/concurrency'
import { getDocDepth, MAX_DEPTH } from './docs.tree.service'
import { parseDocmostZip, type ImportNode } from './docs.import.parser'
import { markdownToTiptapHtml } from './docs.import.markdown'
import { tiptapToText } from './tiptap-to-text'
import {
  normalizeVersionSnapshot,
  versionSnapshotHash,
} from '../version-history/version-history-content'

export interface ImportOptions {
  userId: string
  parentId?: string | null
  projectId?: string | null
  accountId?: string | null
  deliverableId?: string | null
  tagIds?: string[]
}

export interface ImportResult {
  createdDocIds: string[]
  skipped: { title: string; reason: string }[]
  warnings: string[]
  imageCount: number
}

type ChainEntry = {
  id: string
  depth: number
  projectId: string | null
  accountId: string | null
  deliverableId: string | null
}

export async function importDocsFromZip(buf: Buffer, opts: ImportOptions): Promise<ImportResult> {
  const tree = parseDocmostZip(buf)
  const warnings = [...tree.warnings]
  const skipped: { title: string; reason: string }[] = []
  const createdDocIds: string[] = []
  let imageCount = 0

  let parentDepth = 0
  if (opts.parentId) {
    parentDepth = await getDocDepth(opts.parentId)
    if (parentDepth >= MAX_DEPTH) throw new Error('PARENT_TOO_DEEP')
  }

  let parentInherited: {
    projectId: string | null
    accountId: string | null
    deliverableId: string | null
  } | null = null
  if (opts.parentId) {
    const parent = await prisma.doc.findFirst({
      where: { id: opts.parentId, deletedAt: null },
      select: { projectId: true, accountId: true, deliverableId: true },
    })
    if (!parent) throw new Error('PARENT_NOT_FOUND')
    parentInherited = parent
  }

  const pathToDocId = new Map<string, string>()
  const secondPass: Array<{
    docId: string
    markdown: string
    urlMap: Record<string, string>
    attachmentMap: Record<string, string>
    treePath: string
  }> = []

  function resolveInsertionPoint(
    proposedParentId: string | null,
    proposedDepth: number,
    chain: ChainEntry[],
  ): { parentId: string | null; depth: number; flattened: boolean; ancestorTitle?: string } {
    if (proposedDepth <= MAX_DEPTH) {
      return { parentId: proposedParentId, depth: proposedDepth, flattened: false }
    }
    for (let i = chain.length - 1; i >= 0; i--) {
      if (chain[i].depth < MAX_DEPTH) {
        return { parentId: chain[i].id, depth: chain[i].depth + 1, flattened: true }
      }
    }
    const fallbackDepth = opts.parentId ? parentDepth + 1 : 1
    return { parentId: opts.parentId ?? null, depth: fallbackDepth, flattened: true }
  }

  async function importNode(
    node: ImportNode,
    proposedParentId: string | null,
    proposedDepth: number,
    ancestorPath: string,
    chain: ChainEntry[],
  ): Promise<void> {
    const resolved = resolveInsertionPoint(proposedParentId, proposedDepth, chain)
    const effectiveParentId = resolved.parentId
    const effectiveDepth = resolved.depth
    if (resolved.flattened) {
      let ancestorTitle = 'import root'
      if (effectiveParentId) {
        const match = chain.find((c) => c.id === effectiveParentId)
        if (match) {
          ancestorTitle = `ancestor ${match.id}`
        } else if (effectiveParentId === opts.parentId) {
          ancestorTitle = 'supplied parent'
        }
      }
      warnings.push(
        `Flattened "${node.title}" (source depth exceeded ${MAX_DEPTH}); attached to ${ancestorTitle}`,
      )
    }

    let projectId: string | null
    let accountId: string | null
    let deliverableId: string | null
    if (effectiveParentId) {
      const chainMatch = chain.find((c) => c.id === effectiveParentId)
      if (chainMatch) {
        projectId = chainMatch.projectId
        accountId = chainMatch.accountId
        deliverableId = chainMatch.deliverableId
      } else if (effectiveParentId === opts.parentId && parentInherited) {
        projectId = parentInherited.projectId
        accountId = parentInherited.accountId
        deliverableId = parentInherited.deliverableId
      } else {
        projectId = opts.projectId ?? null
        accountId = opts.accountId ?? null
        deliverableId = opts.deliverableId ?? null
      }
    } else {
      projectId = opts.projectId ?? null
      accountId = opts.accountId ?? null
      deliverableId = opts.deliverableId ?? null
    }

    // Ids are pre-allocated so the rendered HTML can embed data-attachment-id before the rows exist.
    const attachmentIds: string[] = node.imageRefs.map(() => randomUUID())
    const attachmentMap: Record<string, string> = {}
    for (let i = 0; i < node.imageRefs.length; i++) {
      attachmentMap[node.imageRefs[i].relPath] = attachmentIds[i]
    }
    const urlMap: Record<string, string> = {}

    const html = markdownToTiptapHtml(node.markdown, { urlMap, attachmentMap })

    // Commit the doc and placeholder attachment rows first so the transaction never depends on R2.
    let doc: { id: string }
    try {
      const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        const created = await tx.doc.create({
          data: {
            title: node.title,
            content: html,
            searchText: tiptapToText(html),
            createdById: opts.userId,
            lastEditedById: opts.userId,
            parentId: effectiveParentId,
            projectId,
            accountId,
            deliverableId,
            ...(opts.tagIds && opts.tagIds.length > 0
              ? { tags: { create: opts.tagIds.map((tagId) => ({ tagId })) } }
              : {}),
          },
          select: { id: true },
        })

        for (let i = 0; i < node.imageRefs.length; i++) {
          const img = node.imageRefs[i]
          const fileName = img.relPath.split('/').pop() || 'image'
          await tx.attachment.create({
            data: {
              id: attachmentIds[i],
              fileName,
              fileSize: img.buffer.length,
              mimeType: img.mime,
              storageKey: `pending/${created.id}/${fileName}`,
              storageUrl: null,
              fileType: 'IMAGE',
              uploadedById: opts.userId,
              docId: created.id,
            },
            select: { id: true },
          })
        }

        return { created }
      })
      doc = result.created
    } catch (err) {
      logger.warn({ err, title: node.title }, 'Doc import transaction failed')
      skipped.push({
        title: node.title,
        reason: err instanceof Error ? err.message : 'doc create failed',
      })
      return
    }

    // Upload to R2 and patch each row; a failure leaves storageUrl null for the retry job.
    imageCount += node.imageRefs.length
    await mapWithConcurrency(node.imageRefs, 8, async (img, i) => {
      const fileName = img.relPath.split('/').pop() || 'image'
      const attachmentId = attachmentIds[i]
      try {
        const { storageKey } = await uploadFile(img.buffer, fileName, img.mime)
        await prisma.attachment.update({
          where: { id: attachmentId },
          data: { storageKey, storageUrl: storageKey },
        })
      } catch (err) {
        logger.error(
          { docId: doc.id, attachmentId, storageKey: `pending/${doc.id}/${fileName}`, err },
          'R2 upload failed — will be retried',
        )
        warnings.push(`Image upload pending for "${fileName}" — will retry in background`)
      }
    })

    createdDocIds.push(doc.id)
    const nodePath = ancestorPath ? `${ancestorPath}/${node.title}` : node.title
    pathToDocId.set(nodePath, doc.id)
    secondPass.push({
      docId: doc.id,
      markdown: node.markdown,
      urlMap,
      attachmentMap,
      treePath: nodePath,
    })

    const selfEntry: ChainEntry = {
      id: doc.id,
      depth: effectiveDepth,
      projectId,
      accountId,
      deliverableId,
    }
    let childChain: ChainEntry[]
    if (!effectiveParentId) {
      childChain = [selfEntry]
    } else {
      const parentIdx = chain.findIndex((c) => c.id === effectiveParentId)
      const truncated = parentIdx >= 0 ? chain.slice(0, parentIdx + 1) : chain.slice()
      childChain = [...truncated, selfEntry]
    }

    for (const child of node.children) {
      await importNode(child, doc.id, effectiveDepth + 1, nodePath, childChain)
    }
  }

  const rootChain: ChainEntry[] =
    opts.parentId && parentInherited
      ? [
          {
            id: opts.parentId,
            depth: parentDepth,
            projectId: parentInherited.projectId,
            accountId: parentInherited.accountId,
            deliverableId: parentInherited.deliverableId,
          },
        ]
      : []
  for (const root of tree.roots) {
    try {
      await importNode(root, opts.parentId ?? null, parentDepth + 1, '', rootChain)
    } catch (err) {
      logger.warn({ err, title: root.title }, 'Import root failed; continuing')
      skipped.push({
        title: root.title,
        reason: err instanceof Error ? err.message : 'import failed',
      })
    }
  }

  await Promise.all(
    secondPass.map(async (item) => {
      const linkRe = /\[([^\]]+)\]\(([^)]+\.md)(?:#[^)]*)?\)/g
      let changed = false
      const rewritten = item.markdown.replace(linkRe, (full, text: string, href: string) => {
        if (/^https?:/i.test(href)) return full
        const base = item.treePath.includes('/')
          ? item.treePath.substring(0, item.treePath.lastIndexOf('/'))
          : ''
        const joined = base ? `${base}/${href}` : href
        const normalized = posixPath.normalize(joined)
        // posixPath.normalize keeps leading `..`; those escape the import tree, so reject them.
        if (normalized.startsWith('../') || normalized === '..') return full
        const target = normalized.replace(/\.md$/, '')
        const targetId = pathToDocId.get(target)
        if (!targetId) return full
        changed = true
        return `[${text}](#/docs/${targetId})`
      })
      if (!changed) return
      try {
        const html = markdownToTiptapHtml(rewritten, {
          urlMap: item.urlMap,
          attachmentMap: item.attachmentMap,
        })
        await prisma.doc.update({
          where: { id: item.docId },
          data: { content: html, searchText: tiptapToText(html), lastEditedById: opts.userId },
        })
      } catch (err) {
        logger.warn({ err, docId: item.docId }, 'Second-pass link rewrite failed')
        warnings.push(`Link rewrite failed for "${item.treePath}"`)
      }
    }),
  )

  if (createdDocIds.length > 0) {
    const importedDocs = await prisma.doc.findMany({
      where: { id: { in: createdDocIds }, deletedAt: null },
      select: { id: true, title: true, content: true },
    })
    const revisions = importedDocs.map((doc: { id: string; title: string; content: string }) => {
      const snapshot = normalizeVersionSnapshot(
        { kind: 'DOCUMENT', id: doc.id },
        { title: doc.title, content: doc.content },
      )
      return {
        id: randomUUID(),
        docId: doc.id,
        taskId: null,
        title: snapshot.title,
        content: snapshot.content,
        contentHash: versionSnapshotHash(snapshot),
        trigger: 'IMPORT' as const,
        primaryEditorId: opts.userId,
      }
    })
    await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      await tx.richTextRevision.createMany({ data: revisions })
      await tx.richTextRevisionContributor.createMany({
        data: revisions.map((revision: { id: string }) => ({
          revisionId: revision.id,
          userId: opts.userId,
        })),
      })
    })
  }

  return { createdDocIds, skipped, warnings, imageCount }
}
