import { beforeEach, describe, expect, it, vi } from 'vitest'

const apiMocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))

vi.mock('@/shared/lib/api', () => ({ api: apiMocks }))

import { restoreVersionHistoryRevision, versionHistoryBasePath } from './version-history-api'
import { versionHistoryQueryKey } from '../hooks/use-version-history'

describe('version history web API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    apiMocks.post.mockResolvedValue({ data: { data: { revisionId: 'restored' } } })
  })

  it('maps document and task-description subjects to their API bases', () => {
    expect(versionHistoryBasePath({ kind: 'DOCUMENT', id: 'd1' })).toBe('/docs/d1/history')
    expect(versionHistoryBasePath({ kind: 'TASK_DESCRIPTION', id: 't1' })).toBe(
      '/tasks/t1/description-history',
    )
  })

  it('posts restores beneath the selected revision', async () => {
    await restoreVersionHistoryRevision({ kind: 'DOCUMENT', id: 'd1' }, 'revision-1')

    expect(apiMocks.post).toHaveBeenCalledWith('/docs/d1/history/revision-1/restore')
  })

  it('uses one stable query-key family per subject', () => {
    expect(versionHistoryQueryKey({ kind: 'TASK_DESCRIPTION', id: 't1' })).toEqual([
      'version-history',
      'TASK_DESCRIPTION',
      't1',
    ])
  })
})
