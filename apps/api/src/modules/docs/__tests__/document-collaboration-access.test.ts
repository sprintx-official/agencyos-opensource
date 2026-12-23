import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  verifyAccessToken: vi.fn(),
  canAccessDoc: vi.fn(),
  loadClientProjectIds: vi.fn(),
}))

vi.mock('../../../shared/lib/tokens', () => ({
  verifyAccessToken: mocks.verifyAccessToken,
}))
vi.mock('../docs.access.service', () => ({ canAccessDoc: mocks.canAccessDoc }))
vi.mock('../../../shared/middleware/client-gate', () => ({
  loadClientProjectIds: mocks.loadClientProjectIds,
}))

import {
  authenticateDocumentCollaboration,
  parseDocumentCollaborationDocumentName,
} from '../document-collaboration-access'

const docId = '97e18c5d-6435-477d-aabb-88b475c60003'

describe('document collaboration access', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.verifyAccessToken.mockReturnValue({ userId: 'user-1', role: 'BUILDER' })
    mocks.canAccessDoc.mockResolvedValue({ allowed: true, permission: 'EDIT' })
    mocks.loadClientProjectIds.mockResolvedValue(['project-1'])
  })

  it('parses canonical document UUID room names', () => {
    expect(parseDocumentCollaborationDocumentName(`doc:${docId}`)).toEqual({ docId })
  })

  it.each(['doc:../secret', `task:${docId}`, 'doc:not-a-uuid', `doc:${docId}:extra`])(
    'rejects invalid room name %s',
    (documentName) => {
      expect(() => parseDocumentCollaborationDocumentName(documentName)).toThrow('Invalid document')
    },
  )

  it('authorizes an editor without forcing the connection read-only', async () => {
    const connectionConfig = { readOnly: false }

    await expect(
      authenticateDocumentCollaboration({
        token: 'verified-token',
        documentName: `doc:${docId}`,
        connectionConfig,
      }),
    ).resolves.toEqual({ docId, userId: 'user-1', role: 'BUILDER', permission: 'EDIT' })

    expect(mocks.canAccessDoc).toHaveBeenCalledWith('user-1', docId, 'BUILDER', undefined)
    expect(connectionConfig.readOnly).toBe(false)
  })

  it('allows a viewer to watch while forcing body updates read-only', async () => {
    mocks.canAccessDoc.mockResolvedValue({ allowed: true, permission: 'VIEW' })
    const connectionConfig = { readOnly: false }

    await authenticateDocumentCollaboration({
      token: 'verified-token',
      documentName: `doc:${docId}`,
      connectionConfig,
    })

    expect(connectionConfig.readOnly).toBe(true)
  })

  it('uses client project memberships for the same access calculation as HTTP routes', async () => {
    mocks.verifyAccessToken.mockReturnValue({ userId: 'client-1', role: 'CLIENT' })

    await authenticateDocumentCollaboration({
      token: 'client-token',
      documentName: `doc:${docId}`,
      connectionConfig: { readOnly: false },
    })

    expect(mocks.loadClientProjectIds).toHaveBeenCalledWith('client-1')
    expect(mocks.canAccessDoc).toHaveBeenCalledWith('client-1', docId, 'CLIENT', ['project-1'])
  })

  it('denies inaccessible documents', async () => {
    mocks.canAccessDoc.mockResolvedValue({ allowed: false, permission: 'VIEW' })

    await expect(
      authenticateDocumentCollaboration({
        token: 'verified-token',
        documentName: `doc:${docId}`,
        connectionConfig: { readOnly: false },
      }),
    ).rejects.toThrow('Document access denied')
  })

  it('denies missing and invalid tokens before access lookup', async () => {
    await expect(
      authenticateDocumentCollaboration({
        token: '',
        documentName: `doc:${docId}`,
        connectionConfig: { readOnly: false },
      }),
    ).rejects.toThrow('Authentication required')

    mocks.verifyAccessToken.mockImplementation(() => {
      throw new Error('expired')
    })
    await expect(
      authenticateDocumentCollaboration({
        token: 'expired-token',
        documentName: `doc:${docId}`,
        connectionConfig: { readOnly: false },
      }),
    ).rejects.toThrow('Authentication failed')
    expect(mocks.canAccessDoc).not.toHaveBeenCalled()
  })
})
