// @vitest-environment jsdom

import { act, useEffect, useRef } from 'react'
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
vi.mock('@/shared/lib/feature-flags', () => ({ isTaskCollaborationEnabled: () => true }))
vi.mock('@/shared/lib/auth', () => ({
  useAuthStore: Object.assign(
    (selector: (state: typeof authState) => unknown) => selector(authState),
    { getState: () => authState },
  ),
}))

import { TaskCollaborationProvider } from './task-collaboration-provider'
import { useTaskCollaboration } from './task-collaboration-context'
import type { TaskCollaborationState } from './task-collaboration-types'

let root: Root | null = null
let latestState: TaskCollaborationState | null = null
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function Probe() {
  const state = useTaskCollaboration()
  useEffect(() => {
    latestState = state
  }, [state])
  return null
}

function AwarenessDuringRender() {
  const state = useTaskCollaboration()
  const fired = useRef(false)
  if (state.provider && !fired.current) {
    fired.current = true
    const configuration = (state.provider as unknown as providerMocks.FakeProvider)
      .configuration as {
      onAwarenessChange(input: { states: Record<string, unknown>[] }): void
    }
    configuration.onAwarenessChange({
      states: [
        {
          clientId: 202,
          user: { id: 'user-2', name: 'Second User', color: '#2563EB' },
        },
      ],
    })
  }
  return null
}

async function render(taskId: string) {
  root ??= createRoot(document.createElement('div'))
  await act(async () => {
    root?.render(
      <TaskCollaborationProvider taskId={taskId}>
        <Probe />
      </TaskCollaborationProvider>,
    )
  })
}

describe('TaskCollaborationProvider', () => {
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

  it('creates one authenticated provider per task and replaces it on task change', async () => {
    await render('task-1')
    const first = providerMocks.instances[0]
    const firstDocument = first.document as { destroy: () => void }
    const destroyDocument = vi.spyOn(firstDocument, 'destroy')

    expect(providerMocks.instances).toHaveLength(1)
    expect(first.configuration).toMatchObject({
      url: 'wss://os-api.example.com/collaboration',
      name: 'task:task-1',
      document: first.document,
    })
    expect((first.configuration.token as () => string)()).toBe('access-token')
    expect(first.awareness.localState).toEqual({
      user: {
        id: 'user-1',
        name: 'First User',
        avatarUrl: null,
        color: expect.stringMatching(/^#[0-9A-F]{6}$/),
        activeField: null,
      },
    })

    await render('task-1')
    expect(providerMocks.instances).toHaveLength(1)

    await render('task-2')
    expect(providerMocks.instances).toHaveLength(2)
    expect(first.destroy).toHaveBeenCalledOnce()
    expect(destroyDocument).toHaveBeenCalledOnce()
    const clearIndex = providerMocks.operations.indexOf('clear')
    expect(providerMocks.operations[clearIndex + 1]).toBe('destroy')
  })

  it('maps status, awareness, and active field without exposing the local user', async () => {
    await render('task-1')
    const provider = providerMocks.instances[0]
    const configuration = provider.configuration as {
      onSynced(input: { state: boolean }): void
      onStatus(input: { status: string }): void
      onAuthenticationFailed(): void
      onAwarenessChange(input: { states: Record<string, unknown>[] }): void
    }

    act(() => configuration.onSynced({ state: true }))
    expect(latestState?.status).toBe('live')

    act(() => configuration.onStatus({ status: 'disconnected' }))
    expect(latestState?.status).toBe('reconnecting')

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
              activeField: 'description',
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
        activeField: 'description',
      },
    ])

    act(() => latestState?.setActiveField('rootCause'))
    expect(provider.setAwarenessField).toHaveBeenLastCalledWith(
      'user',
      expect.objectContaining({ id: 'user-1', activeField: 'rootCause' }),
    )

    act(() => configuration.onAuthenticationFailed())
    expect(latestState?.status).toBe('error')
  })

  it('updates profile awareness without reconnecting and clears it before unmount destroy', async () => {
    await render('task-1')
    const provider = providerMocks.instances[0]

    authState.user.firstName = 'Renamed'
    authState.user.avatarUrl = '/new-avatar.png'
    await render('task-1')

    expect(providerMocks.instances).toHaveLength(1)
    expect(provider.setAwarenessField).toHaveBeenLastCalledWith(
      'user',
      expect.objectContaining({ name: 'Renamed User', avatarUrl: '/new-avatar.png' }),
    )

    await act(async () => root?.unmount())
    root = null
    expect(providerMocks.operations.slice(-2)).toEqual(['clear', 'destroy'])
  })

  it('defers awareness state updates triggered during a child render', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    root = createRoot(document.createElement('div'))

    await act(async () => {
      root?.render(
        <TaskCollaborationProvider taskId="task-1">
          <AwarenessDuringRender />
        </TaskCollaborationProvider>,
      )
      await Promise.resolve()
    })

    expect(
      error.mock.calls.some((args) => String(args[0]).includes('Cannot update a component')),
    ).toBe(false)
    error.mockRestore()
  })
})
