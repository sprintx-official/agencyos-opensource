import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  verifyAccessToken: vi.fn(),
  findAccessibleTask: vi.fn(),
  canWriteTask: vi.fn(),
}))

vi.mock('../../../shared/lib/tokens', () => ({
  verifyAccessToken: mocks.verifyAccessToken,
}))

vi.mock('../tasks.service', () => ({
  findAccessibleTask: mocks.findAccessibleTask,
  canWriteTask: mocks.canWriteTask,
}))

import {
  authenticateTaskCollaboration,
  parseTaskCollaborationDocumentName,
} from '../task-collaboration-access'

const taskId = '97e18c5d-6435-477d-aabb-88b475c60002'

describe('task collaboration access', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.verifyAccessToken.mockReturnValue({ userId: 'user-1', role: 'BUILDER' })
    mocks.findAccessibleTask.mockResolvedValue({ id: taskId, assignedToId: 'user-1' })
    mocks.canWriteTask.mockResolvedValue(true)
  })

  it('parses task UUID document names', () => {
    expect(parseTaskCollaborationDocumentName(`task:${taskId}`)).toEqual({ taskId })
  })

  it.each(['task:../secret', `blocker:${taskId}`, 'task:not-a-uuid', `task:${taskId}:extra`])(
    'rejects invalid document name %s',
    (documentName) => {
      expect(() => parseTaskCollaborationDocumentName(documentName)).toThrow('Invalid document')
    },
  )

  it('returns verified identity with read-write task access', async () => {
    const connectionConfig = { readOnly: false }

    await expect(
      authenticateTaskCollaboration({
        token: 'verified-token',
        documentName: `task:${taskId}`,
        connectionConfig,
      }),
    ).resolves.toEqual({ taskId, userId: 'user-1', role: 'BUILDER' })

    expect(mocks.findAccessibleTask).toHaveBeenCalledWith(
      { userId: 'user-1', role: 'BUILDER' },
      taskId,
    )
    expect(connectionConfig.readOnly).toBe(false)
  })

  it('forces accessible client users into read-only mode', async () => {
    mocks.verifyAccessToken.mockReturnValue({ userId: 'client-1', role: 'CLIENT' })
    mocks.findAccessibleTask.mockResolvedValue({ id: taskId, assignedToId: 'builder-1' })
    mocks.canWriteTask.mockResolvedValue(false)
    const connectionConfig = { readOnly: false }

    await authenticateTaskCollaboration({
      token: 'client-token',
      documentName: `task:${taskId}`,
      connectionConfig,
    })

    expect(connectionConfig.readOnly).toBe(true)
  })

  it('denies an inaccessible or deleted task', async () => {
    mocks.findAccessibleTask.mockResolvedValue(null)

    await expect(
      authenticateTaskCollaboration({
        token: 'verified-token',
        documentName: `task:${taskId}`,
        connectionConfig: { readOnly: false },
      }),
    ).rejects.toThrow('Task access denied')
  })

  it('denies a missing token before task lookup', async () => {
    await expect(
      authenticateTaskCollaboration({
        token: '',
        documentName: `task:${taskId}`,
        connectionConfig: { readOnly: false },
      }),
    ).rejects.toThrow('Authentication required')

    expect(mocks.findAccessibleTask).not.toHaveBeenCalled()
  })

  it('denies an invalid JWT before task lookup', async () => {
    mocks.verifyAccessToken.mockImplementation(() => {
      throw new Error('invalid token')
    })

    await expect(
      authenticateTaskCollaboration({
        token: 'invalid-token',
        documentName: `task:${taskId}`,
        connectionConfig: { readOnly: false },
      }),
    ).rejects.toThrow('Authentication failed')

    expect(mocks.findAccessibleTask).not.toHaveBeenCalled()
  })

  it('uses identity from the verified token', async () => {
    mocks.verifyAccessToken.mockReturnValue({ userId: 'verified-user', role: 'OWNER' })

    const context = await authenticateTaskCollaboration({
      token: 'browser-controlled-value',
      documentName: `task:${taskId}`,
      connectionConfig: { readOnly: false },
    })

    expect(context.userId).toBe('verified-user')
    expect(context.role).toBe('OWNER')
  })
})
