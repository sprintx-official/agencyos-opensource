// @vitest-environment jsdom

import { act, useEffect } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const providerMocks = vi.hoisted(() => {
  const instances: FakeProvider[] = []
  const operations: string[] = []

  class FakeProvider {
    configuration: Record<string, unknown>
    document: { clientID: number }
    awareness = {
      localState: null as Record<string, unknown> | null,
      setLocalState: vi.fn((state: Record<string, unknown> | null) => {
        operations.push(state === null ? 'clear' : 'awareness')
        this.awareness.localState = state
      }),
      getLocalState: vi.fn(() => this.awareness.localState),
    }
    setAwarenessField = vi.fn((key: string, value: unknown) => {
      this.awareness.setLocalState({ ...(this.awareness.localState ?? {}), [key]: value })
    })
    destroy = vi.fn(() => operations.push('destroy'))

    constructor(configuration: Record<string, unknown>) {
      this.configuration = configuration
      this.document = configuration.document as { clientID: number }
      instances.push(this)
    }
  }

  return { FakeProvider, instances, operations }
})

const authState = vi.hoisted(() => ({
  accessToken: 'access-token' as string | null,
  user: {
    id: 'user-1',
    firstName: 'First',
    lastName: 'User',
    avatarUrl: null as string | null,
  },
}))

vi.mock('@hocuspocus/provider', () => ({ HocuspocusProvider: providerMocks.FakeProvider }))
vi.mock('@/shared/lib/api', () => ({ SOCKET_URL: 'https://os-api.example.com' }))
vi.mock('@/shared/lib/feature-flags', () => ({ isDocumentCollaborationEnabled: () => true }))
vi.mock('@/shared/lib/auth', () => ({
  useAuthStore: Object.assign(
    (selector: (state: typeof authState) => unknown) => selector(authState),
    { getState: () => authState },
  ),
}))

import type { DocumentCollaborationState } from './document-collaboration-types'
import { useDocumentCollaboration } from './use-document-collaboration'

let root: Root | null = null
let latestState: DocumentCollaborationState | null = null
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function Probe({ docId }: { docId: string | null }) {
  const state = useDocumentCollaboration(docId)
  useEffect(() => {
    latestState = state
  }, [state])
  return null
}

async function render(docId: string | null) {
  root ??= createRoot(document.createElement('div'))
  await act(async () => {
    root?.render(<Probe docId={docId} />)
  })
}

describe('useDocumentCollaboration', () => {
  beforeEach(() => {
    latestState = null
    providerMocks.instances.length = 0
    providerMocks.operations.length = 0
    authState.accessToken = 'access-token'
    authState.user = {
      id: 'user-1',
      firstName: 'First',
      lastName: 'User',
      avatarUrl: null,
    }
  })

  afterEach(async () => {
    if (root) await act(async () => root?.unmount())
    root = null
    document.body.replaceChildren()
  })

  it('creates one authenticated provider per document and replaces it on selection change', async () => {
    await render('doc-1')
    const first = providerMocks.instances[0]
    const destroyDocument = vi.spyOn(first.document as { destroy: () => void }, 'destroy')

    expect(providerMocks.instances).toHaveLength(1)
    expect(first.configuration).toMatchObject({
      url: 'wss://os-api.example.com/collaboration',
      name: 'doc:doc-1',
      document: first.document,
    })
    expect((first.configuration.token as () => string)()).toBe('access-token')

    await render('doc-1')
    expect(providerMocks.instances).toHaveLength(1)

    await render('doc-2')
    expect(providerMocks.instances).toHaveLength(2)
    expect(first.destroy).toHaveBeenCalledOnce()
    expect(destroyDocument).toHaveBeenCalledOnce()
    expect(providerMocks.operations).toContain('clear')
  })

  it('maps live status and remote awareness without exposing the local user', async () => {
    await render('doc-1')
    const provider = providerMocks.instances[0]
    const configuration = provider.configuration as {
      onSynced(input: { state: boolean }): void
      onStatus(input: { status: string }): void
      onAuthenticationFailed(): void
      onAwarenessChange(input: { states: Record<string, unknown>[] }): void
    }

    act(() => configuration.onSynced({ state: true }))
    expect(latestState?.status).toBe('live')

    await act(async () => {
      configuration.onAwarenessChange({
        states: [
          { clientId: provider.document.clientID, user: provider.awareness.localState?.user },
          {
            clientId: 202,
            user: {
              id: 'user-2',
              name: 'Second User',
              avatarUrl: '/avatar.png',
              color: '#2563EB',
              activeField: 'body',
            },
          },
        ],
      })
      await Promise.resolve()
    })

    expect(latestState?.collaborators).toEqual([
      {
        clientId: 202,
        id: 'user-2',
        name: 'Second User',
        avatarUrl: '/avatar.png',
        color: '#2563EB',
        activeField: 'body',
      },
    ])

    act(() => latestState?.setBodyActive(true))
    expect(provider.setAwarenessField).toHaveBeenLastCalledWith(
      'user',
      expect.objectContaining({ id: 'user-1', activeField: 'body' }),
    )

    act(() => configuration.onStatus({ status: 'disconnected' }))
    expect(latestState?.status).toBe('reconnecting')
    act(() => configuration.onAuthenticationFailed())
    expect(latestState?.status).toBe('error')
  })

  it('does not connect without a selected document', async () => {
    await render(null)

    expect(providerMocks.instances).toHaveLength(0)
    expect(latestState?.status).toBe('disabled')
  })
})
