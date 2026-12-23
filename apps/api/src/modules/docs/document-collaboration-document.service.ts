import type { Prisma } from '@prisma/client'
import * as Y from 'yjs'

import { prisma } from '../../shared/lib/prisma'
import {
  hydrateHistoryForDocumentName,
  pendingHistoryFromStorage,
  pendingHistoryStorageData,
} from '../version-history/version-history-collaboration'
import type { PendingVersionHistoryState } from '../version-history/version-history-pending'
import { tiptapToText } from './tiptap-to-text'
import {
  createDocumentCollaborationDocument,
  documentCollaborationDocumentToHtml,
  normalizeDocumentCollaborationHtml,
} from './document-collaboration-schema'

export interface DocumentCollaborationRuntime {
  replaceBody(input: { docId: string; actorId: string; html: string }): Promise<void>
  appendBody(input: { docId: string; actorId: string; htmlSuffix: string }): Promise<void>
}

interface StoreDocumentCollaborationInput {
  docId: string
  document: Y.Doc
  actorId: string | null
  pendingHistory?: PendingVersionHistoryState | null
}

let documentCollaborationRuntime: DocumentCollaborationRuntime | null = null

export function setDocumentCollaborationRuntime(
  runtime: DocumentCollaborationRuntime | null,
): void {
  documentCollaborationRuntime = runtime
}

export async function replaceCollaborativeDocumentBodyFromRest(input: {
  docId: string
  actorId: string
  html: string
}): Promise<boolean> {
  if (!documentCollaborationRuntime) return false
  await documentCollaborationRuntime.replaceBody(input)
  return true
}

export async function appendCollaborativeDocumentBodyFromRest(input: {
  docId: string
  actorId: string
  htmlSuffix: string
}): Promise<boolean> {
  if (!documentCollaborationRuntime) return false
  await documentCollaborationRuntime.appendBody(input)
  return true
}

export async function loadDocumentCollaborationDocument(docId: string): Promise<Y.Doc> {
  const doc = await prisma.doc.findFirst({
    where: { id: docId, deletedAt: null },
    select: {
      id: true,
      content: true,
      collaborationDocument: {
        select: {
          state: true,
          pendingHistoryStartedAt: true,
          pendingHistoryLastChangedAt: true,
          pendingHistoryPrimaryEditorId: true,
          pendingHistoryContributorIds: true,
        },
      },
    },
  })
  if (!doc) throw new Error('Document not found')

  if (doc.collaborationDocument) {
    const document = new Y.Doc()
    Y.applyUpdate(document, doc.collaborationDocument.state)
    hydrateHistoryForDocumentName(
      `doc:${docId}`,
      document,
      pendingHistoryFromStorage(doc.collaborationDocument),
    )
    return document
  }

  const document = createDocumentCollaborationDocument(doc.content)
  hydrateHistoryForDocumentName(`doc:${docId}`, document, null)
  return document
}

export async function storeDocumentCollaborationDocument({
  docId,
  document,
  actorId,
  pendingHistory = null,
}: StoreDocumentCollaborationInput): Promise<void> {
  const html = documentCollaborationDocumentToHtml(document)
  const state = Buffer.from(Y.encodeStateAsUpdate(document))

  await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const doc = await tx.doc.findFirst({
      where: { id: docId, deletedAt: null },
      select: { id: true, content: true, lastEditedById: true },
    })
    if (!doc) throw new Error('Document not found')

    const pendingData = pendingHistoryStorageData(pendingHistory)
    await tx.docCollaborationDocument.upsert({
      where: { docId },
      create: { docId, state, ...pendingData },
      update: { state, ...pendingData },
    })

    if (normalizeDocumentCollaborationHtml(doc.content) === html) return

    await tx.doc.update({
      where: { id: docId },
      data: {
        content: html,
        searchText: tiptapToText(html),
        ...(actorId ? { lastEditedById: actorId } : {}),
      },
    })
  })
}
