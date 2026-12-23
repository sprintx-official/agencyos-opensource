import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { HocuspocusProvider } from '@hocuspocus/provider'
import * as Y from 'yjs'

import { SOCKET_URL } from '@/shared/lib/api'
import { useAuthStore } from '@/shared/lib/auth'
import { isDocumentCollaborationEnabled } from '@/shared/lib/feature-flags'
import type {
  DocumentCollaborator,
  DocumentCollaborationState,
  DocumentCollaborationStatus,
  DocumentCollaborationUser,
} from './document-collaboration-types'
import {
  documentCollaborationDocumentName,
  documentCollaborationUrl,
  documentCollaboratorColor,
} from './document-collaboration-utils'

export function useDocumentCollaboration(docId: string | null): DocumentCollaborationState {
  const enabled = isDocumentCollaborationEnabled()
  const accessToken = useAuthStore((state) => state.accessToken)
  const userId = useAuthStore((state) => state.user?.id ?? null)
  const firstName = useAuthStore((state) => state.user?.firstName ?? '')
  const lastName = useAuthStore((state) => state.user?.lastName ?? '')
  const avatarUrl = useAuthStore((state) => state.user?.avatarUrl ?? null)
  const [document, setDocument] = useState<Y.Doc | null>(null)
  const [provider, setProvider] = useState<HocuspocusProvider | null>(null)
  const [status, setStatus] = useState<DocumentCollaborationStatus>('disabled')
  const [collaborators, setCollaborators] = useState<DocumentCollaborator[]>([])
  const providerRef = useRef<HocuspocusProvider | null>(null)
  const bodyActiveRef = useRef(false)

  useEffect(() => {
    if (!enabled || !accessToken || !userId || !docId) {
      setDocument(null)
      setProvider(null)
      setStatus('disabled')
      setCollaborators([])
      return
    }

    const collaborationDocument = new Y.Doc()
    bodyActiveRef.current = false
    setDocument(collaborationDocument)
    setStatus('connecting')
    setCollaborators([])
    let active = true

    const collaborationProvider = new HocuspocusProvider({
      url: documentCollaborationUrl(SOCKET_URL),
      name: documentCollaborationDocumentName(docId),
      document: collaborationDocument,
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
        const next = mapAwarenessStates(states, collaborationDocument.clientID)
        queueMicrotask(() => {
          if (active) setCollaborators(next)
        })
      },
    })

    providerRef.current = collaborationProvider
    collaborationProvider.setAwarenessField('user', currentUser(null))
    setProvider(collaborationProvider)

    return () => {
      active = false
      collaborationProvider.awareness?.setLocalState(null)
      collaborationProvider.destroy()
      collaborationDocument.destroy()
      if (providerRef.current === collaborationProvider) providerRef.current = null
    }
  }, [accessToken, docId, enabled, userId])

  useEffect(() => {
    if (!provider || !userId) return
    provider.setAwarenessField('user', currentUser(bodyActiveRef.current ? 'body' : null))
  }, [avatarUrl, firstName, lastName, provider, userId])

  const setBodyActive = useCallback((active: boolean) => {
    bodyActiveRef.current = active
    providerRef.current?.setAwarenessField('user', currentUser(active ? 'body' : null))
  }, [])

  return useMemo(
    () => ({ enabled, document, provider, status, collaborators, setBodyActive }),
    [collaborators, document, enabled, provider, setBodyActive, status],
  )
}

function currentUser(activeField: 'body' | null): DocumentCollaborationUser {
  const user = useAuthStore.getState().user
  if (!user) throw new Error('Authenticated user required for document collaboration')
  return {
    id: user.id,
    name: `${user.firstName} ${user.lastName}`.trim(),
    avatarUrl: user.avatarUrl,
    color: documentCollaboratorColor(user.id),
    activeField,
  }
}

function mapAwarenessStates(
  states: Array<{ clientId: number; [key: string | number]: unknown }>,
  localClientId: number,
): DocumentCollaborator[] {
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
        color: stringValue(state.user.color) || documentCollaboratorColor(id),
        activeField: state.user.activeField === 'body' ? 'body' : null,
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
