import { beforeEach, describe, expect, it, vi } from 'vitest'

const repositoryMocks = vi.hoisted(() => ({
  createRevisionIfChanged: vi.fn(),
  getLatestRevision: vi.fn(),
  getRevisionSelection: vi.fn(),
  listRevisions: vi.fn(),
}))

vi.mock('./version-history.repository', () => repositoryMocks)

import { setVersionHistoryRuntime } from './version-history-runtime'
import { listVersionHistory, restoreVersion } from './version-history.service'

const subject = { kind: 'DOCUMENT' as const, id: 'doc-1' }
const oldRevision = {
  id: 'old',
  title: 'Old title',
  content: '<p>Old body</p>',
  trigger: 'AUTO' as const,
  restoredFromId: null,
  createdAt: '2026-08-23T09:00:00.000Z',
  primaryEditor: null,
  contributors: [],
}

describe('version history service', () => {
  const runtime = {
    capture: vi.fn(),
    flush: vi.fn(),
    replace: vi.fn(),
    markChanged: vi.fn(),
  }

  beforeEach(() => {
    vi.clearAllMocks()
    setVersionHistoryRuntime(runtime)
    repositoryMocks.getLatestRevision.mockResolvedValue(null)
    repositoryMocks.listRevisions.mockResolvedValue({ data: [], nextCursor: null })
    repositoryMocks.createRevisionIfChanged.mockResolvedValue({
      created: true,
      revision: { ...oldRevision, id: 'created' },
    })
    runtime.capture.mockResolvedValue({
      snapshot: { title: 'Current title', content: '<p>Current body</p>' },
      primaryEditorId: 'user-2',
    })
    runtime.flush.mockResolvedValue(undefined)
    runtime.replace.mockResolvedValue(undefined)
  })

  it('lazily creates a baseline before listing an existing subject', async () => {
    await listVersionHistory(subject, { limit: 25 })

    expect(repositoryMocks.createRevisionIfChanged).toHaveBeenCalledWith(
      expect.objectContaining({
        subject,
        primaryEditorId: 'user-2',
        contributorIds: ['user-2'],
        trigger: 'BASELINE',
      }),
    )
    expect(repositoryMocks.listRevisions).toHaveBeenCalledWith(subject, { limit: 25 })
  })

  it('does not capture another baseline when history already exists', async () => {
    repositoryMocks.getLatestRevision.mockResolvedValue(oldRevision)

    await listVersionHistory(subject, { limit: 25 })

    expect(runtime.capture).not.toHaveBeenCalled()
    expect(repositoryMocks.createRevisionIfChanged).not.toHaveBeenCalled()
  })

  it('flushes a safety revision before replacing and appending a restore revision', async () => {
    repositoryMocks.getRevisionSelection.mockResolvedValue({
      revision: oldRevision,
      comparison: null,
    })
    repositoryMocks.createRevisionIfChanged
      .mockResolvedValueOnce({ created: true, revision: { ...oldRevision, id: 'safety' } })
      .mockResolvedValueOnce({ created: true, revision: { ...oldRevision, id: 'restored' } })

    await expect(
      restoreVersion({ subject, revisionId: 'old', actorId: 'user-1' }),
    ).resolves.toEqual({ revisionId: 'restored' })

    expect(runtime.flush.mock.invocationCallOrder[0]).toBeLessThan(
      runtime.replace.mock.invocationCallOrder[0],
    )
    expect(runtime.replace).toHaveBeenCalledWith({
      subject,
      actorId: 'user-1',
      snapshot: { title: 'Old title', content: '<p>Old body</p>' },
    })
    expect(repositoryMocks.createRevisionIfChanged).toHaveBeenLastCalledWith(
      expect.objectContaining({
        subject,
        trigger: 'RESTORE',
        restoredFromId: 'old',
        primaryEditorId: 'user-1',
        contributorIds: ['user-1'],
      }),
    )
  })

  it('rejects a revision outside the requested parent', async () => {
    repositoryMocks.getRevisionSelection.mockResolvedValue(null)

    await expect(
      restoreVersion({ subject, revisionId: 'other-parent', actorId: 'user-1' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
    expect(runtime.replace).not.toHaveBeenCalled()
  })
})
