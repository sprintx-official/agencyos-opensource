import { createServer, type Server as HttpServer } from 'node:http'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'

const hocuspocusMocks = vi.hoisted(() => {
  const instances: FakeServer[] = []

  class FakeServer {
    configuration: Record<string, unknown>
    websocketOptions: Record<string, unknown>
    webSocketServer = {
      handleUpgrade: vi.fn(
        (
          _request: unknown,
          _socket: unknown,
          _head: unknown,
          callback: (webSocket: object) => void,
        ) => callback({}),
      ),
      emit: vi.fn(),
    }
    directDocument = new Y.Doc()
    directConnection = {
      transact: vi.fn(async (callback: (document: Y.Doc) => void) => {
        callback(this.directDocument)
      }),
      disconnect: vi.fn().mockResolvedValue(undefined),
    }
    hocuspocus = {
      openDirectConnection: vi.fn().mockResolvedValue(this.directConnection),
    }
    destroy = vi.fn().mockResolvedValue(undefined)

    constructor(configuration: Record<string, unknown>, websocketOptions: Record<string, unknown>) {
      this.configuration = configuration
      this.websocketOptions = websocketOptions
      instances.push(this)
    }
  }

  return { FakeServer, instances }
})

const serviceMocks = vi.hoisted(() => ({
  load: vi.fn(),
  store: vi.fn(),
  replaceField: vi.fn(),
  authenticate: vi.fn(),
  docLoad: vi.fn(),
  docStore: vi.fn(),
  docReplaceBody: vi.fn(),
  docToHtml: vi.fn(),
  docAuthenticate: vi.fn(),
  historyObserve: vi.fn(),
  historyPending: vi.fn(),
  historyDestroy: vi.fn(),
  historyRuntimeSet: vi.fn(),
  historyRuntimeCreate: vi.fn(),
}))

vi.mock('@hocuspocus/server', () => ({ Server: hocuspocusMocks.FakeServer }))
vi.mock('../task-collaboration-document.service', async (importOriginal) => {
  const original = await importOriginal<typeof import('../task-collaboration-document.service')>()
  return {
    ...original,
    loadTaskCollaborationDocument: serviceMocks.load,
    storeTaskCollaborationDocument: serviceMocks.store,
  }
})
vi.mock('../task-collaboration-schema', async (importOriginal) => {
  const original = await importOriginal<typeof import('../task-collaboration-schema')>()
  return { ...original, replaceTaskCollaborationField: serviceMocks.replaceField }
})
vi.mock('../task-collaboration-access', async (importOriginal) => {
  const original = await importOriginal<typeof import('../task-collaboration-access')>()
  return { ...original, authenticateTaskCollaboration: serviceMocks.authenticate }
})
vi.mock('../../docs/document-collaboration-document.service', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('../../docs/document-collaboration-document.service')>()
  return {
    ...original,
    loadDocumentCollaborationDocument: serviceMocks.docLoad,
    storeDocumentCollaborationDocument: serviceMocks.docStore,
  }
})
vi.mock('../../docs/document-collaboration-schema', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../docs/document-collaboration-schema')>()
  return {
    ...original,
    replaceDocumentCollaborationBody: serviceMocks.docReplaceBody,
    documentCollaborationDocumentToHtml: serviceMocks.docToHtml,
  }
})
vi.mock('../../docs/document-collaboration-access', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../docs/document-collaboration-access')>()
  return {
    ...original,
    authenticateDocumentCollaboration: serviceMocks.docAuthenticate,
  }
})
vi.mock('../../version-history/version-history-collaboration', () => ({
  observeCollaborationChange: serviceMocks.historyObserve,
  pendingHistoryForDocumentName: serviceMocks.historyPending,
  destroyVersionHistoryCollaboration: serviceMocks.historyDestroy,
}))
vi.mock('../../version-history/version-history-runtime', () => ({
  setVersionHistoryRuntime: serviceMocks.historyRuntimeSet,
  createCollaborationVersionHistoryRuntime: serviceMocks.historyRuntimeCreate,
}))

import {
  isTaskCollaborationRuntimeEnabled,
  replaceCollaborativeFieldsFromRest,
} from '../task-collaboration-document.service'
import {
  appendCollaborativeDocumentBodyFromRest,
  replaceCollaborativeDocumentBodyFromRest,
} from '../../docs/document-collaboration-document.service'
import { destroyTaskCollaboration, initTaskCollaboration } from '../task-collaboration-server'

const taskId = '97e18c5d-6435-477d-aabb-88b475c60002'
const docId = '97e18c5d-6435-477d-aabb-88b475c60003'
let httpServer: HttpServer | null = null

describe('task collaboration server', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    hocuspocusMocks.instances.length = 0
    serviceMocks.load.mockResolvedValue(new Y.Doc())
    serviceMocks.store.mockResolvedValue(undefined)
    serviceMocks.authenticate.mockResolvedValue({ taskId, userId: 'user-1', role: 'BUILDER' })
    serviceMocks.docLoad.mockResolvedValue(new Y.Doc())
    serviceMocks.docStore.mockResolvedValue(undefined)
    serviceMocks.docToHtml.mockReturnValue('<p>Current</p>')
    serviceMocks.docAuthenticate.mockResolvedValue({
      docId,
      userId: 'user-1',
      role: 'BUILDER',
      permission: 'EDIT',
    })
    serviceMocks.historyObserve.mockResolvedValue(undefined)
    serviceMocks.historyPending.mockReturnValue(null)
    serviceMocks.historyRuntimeCreate.mockReturnValue({
      capture: vi.fn(),
      flush: vi.fn(),
      replace: vi.fn(),
      markChanged: vi.fn(),
    })
  })

  afterEach(async () => {
    await destroyTaskCollaboration()
    if (httpServer?.listening) {
      await new Promise<void>((resolve, reject) =>
        httpServer?.close((error) => (error ? reject(error) : resolve())),
      )
    }
    httpServer = null
  })

  it('claims only collaboration upgrades and configures the payload limit', () => {
    httpServer = createServer()
    initTaskCollaboration(httpServer)
    const collaboration = hocuspocusMocks.instances[0]
    const socket = { destroy: vi.fn() }

    httpServer.emit('upgrade', { url: '/socket.io/?EIO=4' }, socket, Buffer.alloc(0))
    expect(collaboration.webSocketServer.handleUpgrade).not.toHaveBeenCalled()

    httpServer.emit('upgrade', { url: '/collaboration?token=ignored' }, socket, Buffer.alloc(0))
    expect(collaboration.webSocketServer.handleUpgrade).toHaveBeenCalledOnce()
    expect(collaboration.webSocketServer.emit).toHaveBeenCalledWith(
      'connection',
      {},
      expect.objectContaining({ url: '/collaboration?token=ignored' }),
    )
    expect(collaboration.websocketOptions).toEqual({ maxPayload: 1_048_576 })
    expect(serviceMocks.historyRuntimeSet).toHaveBeenCalledWith(
      expect.objectContaining({
        capture: expect.any(Function),
        flush: expect.any(Function),
        replace: expect.any(Function),
        markChanged: expect.any(Function),
      }),
    )
  })

  it('loads and stores task documents with authenticated context', async () => {
    httpServer = createServer()
    initTaskCollaboration(httpServer)
    const configuration = hocuspocusMocks.instances[0].configuration as {
      onAuthenticate(input: unknown): Promise<unknown>
      onLoadDocument(input: { documentName: string }): Promise<Y.Doc>
      onChange(input: {
        documentName: string
        document: Y.Doc
        context: { userId: string }
      }): Promise<void>
      onStoreDocument(input: {
        documentName: string
        document: Y.Doc
        context: { userId: string }
      }): Promise<void>
    }
    const document = new Y.Doc()
    const authentication = {
      token: 'token',
      documentName: `task:${taskId}`,
      connectionConfig: { readOnly: false },
    }

    await configuration.onAuthenticate(authentication)
    await configuration.onLoadDocument({ documentName: `task:${taskId}` })
    await configuration.onChange({
      documentName: `task:${taskId}`,
      document,
      context: { userId: 'user-1' },
    })
    await configuration.onStoreDocument({
      documentName: `task:${taskId}`,
      document,
      context: { userId: 'user-1' },
    })

    expect(serviceMocks.authenticate).toHaveBeenCalledWith(authentication)
    expect(serviceMocks.load).toHaveBeenCalledWith(taskId)
    expect(serviceMocks.historyObserve).toHaveBeenCalledWith({
      documentName: `task:${taskId}`,
      document,
      actorId: 'user-1',
    })
    expect(serviceMocks.store).toHaveBeenCalledWith({
      taskId,
      document,
      actorId: 'user-1',
      pendingHistory: null,
    })
    expect(hocuspocusMocks.instances[0].configuration).toEqual(
      expect.objectContaining({ debounce: 1500, maxDebounce: 5000 }),
    )
  })

  it('uses a direct connection for REST field replacement and always disconnects', async () => {
    httpServer = createServer()
    initTaskCollaboration(httpServer)
    const collaboration = hocuspocusMocks.instances[0]

    await replaceCollaborativeFieldsFromRest({
      taskId,
      actorId: 'user-1',
      fields: { description: '<p>REST update</p>', rootCause: '<p>Cause</p>' },
    })

    expect(collaboration.hocuspocus.openDirectConnection).toHaveBeenCalledWith(`task:${taskId}`, {
      taskId,
      userId: 'user-1',
      role: 'SERVER',
    })
    expect(serviceMocks.replaceField).toHaveBeenCalledTimes(2)
    expect(collaboration.directConnection.disconnect).toHaveBeenCalledOnce()
  })

  it('loads and stores document rooms with document authorization', async () => {
    httpServer = createServer()
    initTaskCollaboration(httpServer)
    const configuration = hocuspocusMocks.instances[0].configuration as {
      onAuthenticate(input: unknown): Promise<unknown>
      onLoadDocument(input: { documentName: string }): Promise<Y.Doc>
      onStoreDocument(input: {
        documentName: string
        document: Y.Doc
        context: { userId: string }
      }): Promise<void>
    }
    const document = new Y.Doc()
    const authentication = {
      token: 'token',
      documentName: `doc:${docId}`,
      connectionConfig: { readOnly: false },
    }

    await configuration.onAuthenticate(authentication)
    await configuration.onLoadDocument({ documentName: `doc:${docId}` })
    await configuration.onStoreDocument({
      documentName: `doc:${docId}`,
      document,
      context: { userId: 'user-1' },
    })

    expect(serviceMocks.docAuthenticate).toHaveBeenCalledWith(authentication)
    expect(serviceMocks.docLoad).toHaveBeenCalledWith(docId)
    expect(serviceMocks.docStore).toHaveBeenCalledWith({
      docId,
      document,
      actorId: 'user-1',
      pendingHistory: null,
    })
  })

  it('uses direct document connections for REST replace and append operations', async () => {
    httpServer = createServer()
    initTaskCollaboration(httpServer)
    const collaboration = hocuspocusMocks.instances[0]

    await replaceCollaborativeDocumentBodyFromRest({
      docId,
      actorId: 'user-1',
      html: '<p>Replacement</p>',
    })
    await appendCollaborativeDocumentBodyFromRest({
      docId,
      actorId: 'user-1',
      htmlSuffix: '<p>Suffix</p>',
    })

    expect(collaboration.hocuspocus.openDirectConnection).toHaveBeenCalledWith(`doc:${docId}`, {
      docId,
      userId: 'user-1',
      role: 'SERVER',
      permission: 'EDIT',
    })
    expect(serviceMocks.docReplaceBody).toHaveBeenNthCalledWith(
      1,
      collaboration.directDocument,
      '<p>Replacement</p>',
    )
    expect(serviceMocks.docReplaceBody).toHaveBeenNthCalledWith(
      2,
      collaboration.directDocument,
      '<p>Current</p><p>Suffix</p>',
    )
    expect(collaboration.directConnection.disconnect).toHaveBeenCalledTimes(2)
  })

  it('destroys collaboration without closing the shared HTTP server', async () => {
    httpServer = createServer()
    await new Promise<void>((resolve) => httpServer?.listen(0, resolve))
    initTaskCollaboration(httpServer)
    const collaboration = hocuspocusMocks.instances[0]

    await destroyTaskCollaboration()

    expect(collaboration.destroy).toHaveBeenCalledOnce()
    expect(isTaskCollaborationRuntimeEnabled()).toBe(false)
    expect(serviceMocks.historyDestroy).toHaveBeenCalledOnce()
    expect(serviceMocks.historyRuntimeSet).toHaveBeenLastCalledWith(null)
    expect(httpServer.listening).toBe(true)
  })
})
