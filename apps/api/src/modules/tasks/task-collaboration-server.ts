import type { IncomingMessage, Server as HttpServer } from 'node:http'
import type { Duplex } from 'node:stream'
import { Server } from '@hocuspocus/server'

import { logger } from '../../shared/lib/logger'
import {
  loadTaskCollaborationDocument,
  setTaskCollaborationRuntime,
  storeTaskCollaborationDocument,
} from './task-collaboration-document.service'
import {
  authenticateTaskCollaboration,
  parseTaskCollaborationDocumentName,
  type TaskCollaborationContext,
} from './task-collaboration-access'
import {
  replaceTaskCollaborationField,
  type TaskCollaborationField,
} from './task-collaboration-schema'
import {
  loadDocumentCollaborationDocument,
  setDocumentCollaborationRuntime,
  storeDocumentCollaborationDocument,
} from '../docs/document-collaboration-document.service'
import {
  authenticateDocumentCollaboration,
  parseDocumentCollaborationDocumentName,
  type DocumentCollaborationContext,
} from '../docs/document-collaboration-access'
import {
  documentCollaborationDocumentToHtml,
  replaceDocumentCollaborationBody,
} from '../docs/document-collaboration-schema'
import {
  destroyVersionHistoryCollaboration,
  observeCollaborationChange,
  pendingHistoryForDocumentName,
} from '../version-history/version-history-collaboration'
import {
  createCollaborationVersionHistoryRuntime,
  setVersionHistoryRuntime,
} from '../version-history/version-history-runtime'

type UpgradeHandler = (request: IncomingMessage, socket: Duplex, head: Buffer) => void

let collaborationServer: Server | null = null
let sharedHttpServer: HttpServer | null = null
let upgradeHandler: UpgradeHandler | null = null

export function initTaskCollaboration(httpServer: HttpServer): Server {
  if (collaborationServer) return collaborationServer

  const collaboration = new Server(
    {
      name: 'agencyos-collaboration',
      quiet: true,
      stopOnSignals: false,
      debounce: 1500,
      maxDebounce: 5000,
      timeout: 30_000,
      unloadImmediately: true,
      onAuthenticate: async ({ token, documentName, connectionConfig }) => {
        if (documentName.startsWith('doc:')) {
          return authenticateDocumentCollaboration({ token, documentName, connectionConfig })
        }
        return authenticateTaskCollaboration({ token, documentName, connectionConfig })
      },
      onLoadDocument: async ({ documentName }) => {
        if (documentName.startsWith('doc:')) {
          const { docId } = parseDocumentCollaborationDocumentName(documentName)
          return loadDocumentCollaborationDocument(docId)
        }
        const { taskId } = parseTaskCollaborationDocumentName(documentName)
        return loadTaskCollaborationDocument(taskId)
      },
      onChange: async ({ documentName, document, context }) => {
        const actorId = (context as { userId?: unknown } | undefined)?.userId
        if (typeof actorId !== 'string') return
        await observeCollaborationChange({ documentName, document, actorId })
      },
      onStoreDocument: async ({ documentName, document, context }) => {
        const pendingHistory = pendingHistoryForDocumentName(documentName)
        if (documentName.startsWith('doc:')) {
          const { docId } = parseDocumentCollaborationDocumentName(documentName)
          await storeDocumentCollaborationDocument({
            docId,
            document,
            actorId: (context as DocumentCollaborationContext | undefined)?.userId ?? null,
            pendingHistory,
          })
          return
        }
        const { taskId } = parseTaskCollaborationDocumentName(documentName)
        await storeTaskCollaborationDocument({
          taskId,
          document,
          actorId: (context as TaskCollaborationContext | undefined)?.userId ?? null,
          pendingHistory,
        })
      },
    },
    { maxPayload: 1_048_576 },
  )

  const handleUpgrade: UpgradeHandler = (request, socket, head) => {
    const pathname = new URL(request.url ?? '/', 'http://localhost').pathname
    if (pathname !== '/collaboration') return

    try {
      collaboration.webSocketServer.handleUpgrade(request, socket, head, (webSocket) => {
        collaboration.webSocketServer.emit('connection', webSocket, request)
      })
    } catch (error) {
      logger.error({ err: error }, 'Collaboration upgrade failed')
      socket.destroy()
    }
  }

  httpServer.on('upgrade', handleUpgrade)
  setTaskCollaborationRuntime({
    replaceFields: async ({ taskId, actorId, fields }) => {
      const directConnection = await collaboration.hocuspocus.openDirectConnection(
        `task:${taskId}`,
        { taskId, userId: actorId, role: 'SERVER' },
      )
      try {
        await directConnection.transact((document) => {
          for (const [field, html] of Object.entries(fields)) {
            replaceTaskCollaborationField(document, field as TaskCollaborationField, html)
          }
        })
      } finally {
        await directConnection.disconnect()
      }
    },
  })
  setDocumentCollaborationRuntime({
    replaceBody: async ({ docId, actorId, html }) => {
      await withDocumentDirectConnection(collaboration, docId, actorId, (document) => {
        replaceDocumentCollaborationBody(document, html)
      })
    },
    appendBody: async ({ docId, actorId, htmlSuffix }) => {
      await withDocumentDirectConnection(collaboration, docId, actorId, (document) => {
        const current = documentCollaborationDocumentToHtml(document)
        replaceDocumentCollaborationBody(document, `${current}${htmlSuffix}`)
      })
    },
  })
  setVersionHistoryRuntime(createCollaborationVersionHistoryRuntime(collaboration))

  collaborationServer = collaboration
  sharedHttpServer = httpServer
  upgradeHandler = handleUpgrade
  return collaboration
}

/** Drops a user's editing sessions so they reconnect under their current access. */
export function closeCollaborationFor(userId: string): void {
  collaborationServer?.hocuspocus.documents.forEach((document) => {
    document.getConnections().forEach((connection) => {
      if ((connection.context as { userId?: unknown } | undefined)?.userId === userId) {
        connection.close()
      }
    })
  })
}

export async function destroyTaskCollaboration(): Promise<void> {
  const collaboration = collaborationServer
  if (!collaboration) return

  collaborationServer = null
  setTaskCollaborationRuntime(null)
  setDocumentCollaborationRuntime(null)
  setVersionHistoryRuntime(null)
  destroyVersionHistoryCollaboration()
  if (sharedHttpServer && upgradeHandler) {
    sharedHttpServer.off('upgrade', upgradeHandler)
  }
  sharedHttpServer = null
  upgradeHandler = null
  await collaboration.destroy()
}

async function withDocumentDirectConnection(
  collaboration: Server,
  docId: string,
  actorId: string,
  update: (document: import('yjs').Doc) => void,
): Promise<void> {
  const directConnection = await collaboration.hocuspocus.openDirectConnection(`doc:${docId}`, {
    docId,
    userId: actorId,
    role: 'SERVER',
    permission: 'EDIT',
  })
  try {
    await directConnection.transact(update)
  } finally {
    await directConnection.disconnect()
  }
}
