import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { HocuspocusProvider } from '@hocuspocus/provider'
import * as Y from 'yjs'

import { SOCKET_URL } from '@/shared/lib/api'
import { useAuthStore } from '@/shared/lib/auth'
import { isTaskCollaborationEnabled } from '@/shared/lib/feature-flags'
import type {
  TaskCollaborator,
  TaskCollaborationState,
  TaskCollaborationStatus,
  TaskCollaborationUser,
} from './task-collaboration-types'
import {
  collaboratorColor,
  taskCollaborationDocumentName,
  taskCollaborationUrl,
} from './task-collaboration-utils'
import { TaskCollaborationContext } from './task-collaboration-context'

export function TaskCollaborationProvider({
  taskId,
  children,
}: {
  taskId: string
  children: ReactNode
}) {
  const enabled = isTaskCollaborationEnabled()
  const accessToken = useAuthStore((state) => state.accessToken)
  const userId = useAuthStore((state) => state.user?.id ?? null)
  const firstName = useAuthStore((state) => state.user?.firstName ?? '')
  const lastName = useAuthStore((state) => state.user?.lastName ?? '')
  const avatarUrl = useAuthStore((state) => state.user?.avatarUrl ?? null)
  const [document, setDocument] = useState<Y.Doc | null>(null)
  const [provider, setProvider] = useState<HocuspocusProvider | null>(null)
  const [status, setStatus] = useState<TaskCollaborationStatus>('disabled')
  const [collaborators, setCollaborators] = useState<TaskCollaborator[]>([])
  const providerRef = useRef<HocuspocusProvider | null>(null)
  const activeFieldRef = useRef<string | null>(null)

  useEffect(() => {
    if (!enabled || !accessToken || !userId) {
      setDocument(null)
      setProvider(null)
      setStatus('disabled')
      setCollaborators([])
      return
    }

    const taskDocument = new Y.Doc()
    activeFieldRef.current = null
    setDocument(taskDocument)
    setStatus('connecting')
    setCollaborators([])
    let active = true

    const taskProvider = new HocuspocusProvider({
      url: taskCollaborationUrl(SOCKET_URL),
      name: taskCollaborationDocumentName(taskId),
      document: taskDocument,
      token: () => useAuthStore.getState().accessToken ?? '',
      onStatus: ({ status: providerStatus }) => {
        if (providerStatus === 'disconnected') {
          setStatus((current) => (current === 'error' ? current : 'reconnecting'))
          return
        }
        if (providerStatus === 'connecting') {
          setStatus((current) => (current === 'live' ? 'reconnecting' : 'connecting'))
        }
      },
      onSynced: ({ state }) => {
        if (state) setStatus('live')
      },
      onAuthenticationFailed: () => setStatus('error'),
      onAwarenessChange: ({ states }) => {
        const nextCollaborators = mapAwarenessStates(states, taskDocument.clientID)
        queueMicrotask(() => {
          if (active) setCollaborators(nextCollaborators)
        })
      },
    })

    providerRef.current = taskProvider
    taskProvider.setAwarenessField('user', currentUser(null))
    setProvider(taskProvider)

    return () => {
      active = false
      taskProvider.awareness?.setLocalState(null)
      taskProvider.destroy()
      taskDocument.destroy()
      if (providerRef.current === taskProvider) providerRef.current = null
    }
  }, [accessToken, enabled, taskId, userId])

  useEffect(() => {
    if (!provider || !userId) return
    provider.setAwarenessField('user', currentUser(activeFieldRef.current))
  }, [avatarUrl, firstName, lastName, provider, userId])

  const setActiveField = useCallback((field: string | null) => {
    activeFieldRef.current = field
    providerRef.current?.setAwarenessField('user', currentUser(field))
  }, [])

  const value = useMemo<TaskCollaborationState>(
    () => ({ document, provider, status, collaborators, setActiveField }),
    [collaborators, document, provider, setActiveField, status],
  )

  return (
    <TaskCollaborationContext.Provider value={value}>{children}</TaskCollaborationContext.Provider>
  )
}

function currentUser(activeField: string | null): TaskCollaborationUser {
  const user = useAuthStore.getState().user
  if (!user) throw new Error('Authenticated user required for task collaboration')
  return {
    id: user.id,
    name: `${user.firstName} ${user.lastName}`.trim(),
    avatarUrl: user.avatarUrl,
    color: collaboratorColor(user.id),
    activeField,
  }
}

function mapAwarenessStates(
  states: Array<{ clientId: number; [key: string | number]: unknown }>,
  localClientId: number,
): TaskCollaborator[] {
  return states.flatMap((state) => {
    if (state.clientId === localClientId || !isRecord(state.user)) return []
    const id = stringValue(state.user.id)
    if (!id) return []
    return [
      {
        clientId: state.clientId,
        id,
        name: stringValue(state.user.name) || 'Unknown user',
        avatarUrl: nullableString(state.user.avatarUrl),
        color: stringValue(state.user.color) || collaboratorColor(id),
        activeField: nullableString(state.user.activeField),
      },
    ]
  })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function stringValue(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function nullableString(value: unknown): string | null {
  return typeof value === 'string' ? value : null
}
