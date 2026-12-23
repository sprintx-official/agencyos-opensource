import { createServer, type Server as HttpServer } from 'node:http'
import { HocuspocusProvider } from '@hocuspocus/provider'
import WebSocket from 'ws'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'

const taskId = '97e18c5d-6435-477d-aabb-88b475c60002'
const documentName = `task:${taskId}`

const persistence = vi.hoisted(() => ({
  state: null as Uint8Array | null,
  storeWaiters: [] as Array<() => void>,
}))

vi.mock('../task-collaboration-document.service', async () => {
  const Y = await import('yjs')
  return {
    loadTaskCollaborationDocument: vi.fn(async () => {
      const document = new Y.Doc()
      if (persistence.state) Y.applyUpdate(document, persistence.state)
      return document
    }),
    storeTaskCollaborationDocument: vi.fn(async ({ document }: { document: Y.Doc }) => {
      persistence.state = Y.encodeStateAsUpdate(document)
      for (const resolve of persistence.storeWaiters.splice(0)) resolve()
    }),
    setTaskCollaborationRuntime: vi.fn(),
  }
})

vi.mock('../task-collaboration-access', () => ({
  parseTaskCollaborationDocumentName: (name: string) => {
    if (name !== documentName) throw new Error('Invalid document')
    return { taskId }
  },
  authenticateTaskCollaboration: vi.fn(
    async ({
      token,
      connectionConfig,
    }: {
      token: string
      connectionConfig: { readOnly: boolean }
    }) => {
      if (!['writer-a', 'writer-b', 'client'].includes(token)) {
        throw new Error('Authentication failed')
      }
      if (token === 'client') connectionConfig.readOnly = true
      return { taskId, userId: token, role: token === 'client' ? 'CLIENT' : 'BUILDER' }
    },
  ),
}))

import { destroyTaskCollaboration, initTaskCollaboration } from '../task-collaboration-server'

interface TestProvider {
  document: Y.Doc
  provider: HocuspocusProvider
  waitForSync(): Promise<void>
  waitForStatus(status: string): Promise<void>
}

let httpServer: HttpServer | null = null
let url = ''
const clients: TestProvider[] = []

describe('task collaboration lifecycle', () => {
  beforeEach(async () => {
    persistence.state = null
    persistence.storeWaiters.length = 0
    httpServer = createServer()
    await new Promise<void>((resolve) => httpServer?.listen(0, '127.0.0.1', resolve))
    const address = httpServer.address()
    if (!address || typeof address === 'string') throw new Error('HTTP server address unavailable')
    url = `ws://127.0.0.1:${address.port}/collaboration`
    initTaskCollaboration(httpServer)
  })

  afterEach(async () => {
    for (const client of clients.splice(0)) {
      client.provider.destroy()
      client.document.destroy()
    }
    await destroyTaskCollaboration()
    if (httpServer?.listening) {
      await new Promise<void>((resolve, reject) =>
        httpServer?.close((error) => (error ? reject(error) : resolve())),
      )
    }
    httpServer = null
  })

  it('converges, recovers offline edits and restart state, and rejects client writes', async () => {
    const first = createProvider('writer-a')
    const second = createProvider('writer-b')
    await Promise.all([first.waitForSync(), second.waitForSync()])

    insertDescription(first.document, 'Alpha')
    insertDescription(second.document, 'Beta')
    await waitForEquivalentState(first.document, second.document)
    expect(descriptionText(first.document)).toContain('Alpha')
    expect(descriptionText(first.document)).toContain('Beta')

    const disconnected = second.waitForStatus('disconnected')
    second.provider.disconnect()
    await disconnected
    insertDescription(first.document, 'Online')
    insertDescription(second.document, 'Offline')
    await second.provider.connect()
    await second.waitForSync()
    await waitForEquivalentState(first.document, second.document)
    expect(descriptionText(first.document)).toContain('Online')
    expect(descriptionText(first.document)).toContain('Offline')

    const expectedText = descriptionText(first.document)
    const stored = waitForStore()
    first.provider.destroy()
    second.provider.destroy()
    await stored
    await destroyTaskCollaboration()
    initTaskCollaboration(httpServer!)

    const restarted = createProvider('writer-a')
    await restarted.waitForSync()
    expect(descriptionText(restarted.document)).toBe(expectedText)

    const client = createProvider('client')
    await client.waitForSync()
    expect(client.provider.authorizedScope).toBe('readonly')
    expect(descriptionText(client.document)).toBe(expectedText)
    insertDescription(client.document, 'Forbidden')
    expect(client.provider.hasUnsyncedChanges).toBe(true)

    const observer = createProvider('writer-b')
    await observer.waitForSync()
    expect(descriptionText(observer.document)).toBe(expectedText)
    expect(descriptionText(observer.document)).not.toContain('Forbidden')
  })
})

function createProvider(token: string): TestProvider {
  const document = new Y.Doc()
  const syncWaiters: Array<() => void> = []
  const statusWaiters = new Map<string, Array<() => void>>()
  const configuration = {
    url,
    name: documentName,
    document,
    token,
    WebSocketPolyfill: WebSocket,
    onSynced: ({ state }: { state: boolean }) => {
      if (state) for (const resolve of syncWaiters.splice(0)) resolve()
    },
    onStatus: ({ status }: { status: string }) => {
      for (const resolve of statusWaiters.get(status)?.splice(0) ?? []) resolve()
    },
  }
  const provider = new HocuspocusProvider(configuration)
  const client = {
    document,
    provider,
    waitForSync: () => {
      if (provider.synced) return Promise.resolve()
      return boundedPromise('provider sync', (resolve) => syncWaiters.push(resolve))
    },
    waitForStatus: (status: string) =>
      boundedPromise(`provider status ${status}`, (resolve) => {
        if (provider.configuration.websocketProvider.status === status) resolve()
        else statusWaiters.set(status, [...(statusWaiters.get(status) ?? []), resolve])
      }),
  }
  clients.push(client)
  return client
}

function insertDescription(document: Y.Doc, value: string): void {
  const paragraph = new Y.XmlElement('paragraph')
  const text = new Y.XmlText()
  text.insert(0, value)
  paragraph.insert(0, [text])
  const description = document.getXmlFragment('description')
  description.insert(description.length, [paragraph])
}

function descriptionText(document: Y.Doc): string {
  return document.getXmlFragment('description').toString()
}

function waitForEquivalentState(...documents: Y.Doc[]): Promise<void> {
  return boundedPromise('document convergence', (resolve) => {
    const check = () => {
      const vectors = documents.map((document) => Buffer.from(Y.encodeStateVector(document)))
      if (vectors.every((vector) => vector.equals(vectors[0]))) {
        for (const document of documents) document.off('update', check)
        resolve()
      }
    }
    for (const document of documents) document.on('update', check)
    check()
  })
}

function waitForStore(): Promise<void> {
  return boundedPromise('document store', (resolve) => persistence.storeWaiters.push(resolve))
}

function boundedPromise(label: string, subscribe: (resolve: () => void) => void): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(`Timed out waiting for ${label}`)), 5000)
    subscribe(() => {
      clearTimeout(timeout)
      resolve()
    })
  })
}
