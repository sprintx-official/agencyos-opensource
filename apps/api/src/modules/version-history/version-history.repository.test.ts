import { beforeEach, describe, expect, it, vi } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  richTextRevision: {
    create: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
  },
  $transaction: vi.fn(),
}))

vi.mock('../../shared/lib/prisma', () => ({ prisma: prismaMock }))

import { decodeVersionHistoryCursor } from './version-history-cursor'
import { versionSnapshotHash } from './version-history-content'
import {
  createRevisionIfChanged,
  getRevisionSelection,
  listRevisions,
} from './version-history.repository'

const createdAt = new Date('2026-08-23T10:00:00.000Z')
const editor = {
  id: 'user-1',
  firstName: 'Sam',
  lastName: 'Brooks',
  avatarUrl: null,
}

function revision(id: string, content = '<p>Body</p>', date = createdAt) {
  return {
    id,
    docId: 'doc-1',
    taskId: null,
    title: 'One',
    content,
    contentHash: `hash-${id}`,
    trigger: 'AUTO',
    primaryEditorId: editor.id,
    restoredFromId: null,
    createdAt: date,
    primaryEditor: editor,
    contributors: [{ user: editor }],
  }
}

describe('version history repository', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    prismaMock.$transaction.mockImplementation((callback: (client: typeof prismaMock) => unknown) =>
      callback(prismaMock),
    )
    prismaMock.richTextRevision.findFirst.mockResolvedValue(null)
    prismaMock.richTextRevision.findMany.mockResolvedValue([])
  })

  it('hashes the title as part of a document snapshot', () => {
    expect(versionSnapshotHash({ title: 'One', content: '<p>Body</p>' })).not.toBe(
      versionSnapshotHash({ title: 'Two', content: '<p>Body</p>' }),
    )
  })

  it('does not insert a revision when the latest content hash matches', async () => {
    prismaMock.richTextRevision.findFirst.mockResolvedValue({ contentHash: 'same' })

    await expect(
      createRevisionIfChanged({
        subject: { kind: 'DOCUMENT', id: 'doc-1' },
        snapshot: { title: 'One', content: '<p>Body</p>' },
        contentHash: 'same',
        primaryEditorId: 'user-1',
        contributorIds: ['user-1'],
        trigger: 'AUTO',
      }),
    ).resolves.toEqual({ created: false, revision: null })
    expect(prismaMock.richTextRevision.create).not.toHaveBeenCalled()
  })

  it('creates one contributor row per user under the selected parent', async () => {
    prismaMock.richTextRevision.create.mockResolvedValue(revision('revision-1'))

    await createRevisionIfChanged({
      subject: { kind: 'DOCUMENT', id: 'doc-1' },
      snapshot: { title: 'One', content: '<p>Body</p>' },
      contentHash: 'changed',
      primaryEditorId: 'user-2',
      contributorIds: ['user-2', 'user-1', 'user-2'],
      trigger: 'AUTO',
    })

    expect(prismaMock.richTextRevision.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          docId: 'doc-1',
          taskId: null,
          contributors: { create: [{ userId: 'user-2' }, { userId: 'user-1' }] },
        }),
      }),
    )
  })

  it('returns newest-first pages with a stable cursor scoped to the subject', async () => {
    const rows = [
      revision('revision-3', '<p>Three</p>', new Date('2026-08-23T12:00:00.000Z')),
      revision('revision-2', '<p>Two</p>', new Date('2026-08-23T11:00:00.000Z')),
      revision('revision-1', '<p>One</p>', new Date('2026-08-23T10:00:00.000Z')),
    ]
    prismaMock.richTextRevision.findMany.mockResolvedValue(rows)

    const page = await listRevisions({ kind: 'TASK_DESCRIPTION', id: 'task-1' }, { limit: 2 })

    expect(prismaMock.richTextRevision.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { taskId: 'task-1' },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 3,
      }),
    )
    expect(page.data.map((item) => item.id)).toEqual(['revision-3', 'revision-2'])
    expect(decodeVersionHistoryCursor(page.nextCursor!)).toEqual({
      createdAt: rows[1].createdAt,
      id: 'revision-2',
    })
  })

  it('rejects malformed cursors', async () => {
    await expect(
      listRevisions({ kind: 'DOCUMENT', id: 'doc-1' }, { limit: 25, cursor: 'invalid' }),
    ).rejects.toThrow('Invalid version history cursor')
  })

  it('returns the selected revision with its immediately older comparison', async () => {
    const selected = revision('revision-2', '<p>Two</p>')
    const older = revision('revision-1', '<p>One</p>', new Date('2026-08-23T09:00:00.000Z'))
    prismaMock.richTextRevision.findFirst
      .mockResolvedValueOnce(selected)
      .mockResolvedValueOnce(older)

    const result = await getRevisionSelection({ kind: 'DOCUMENT', id: 'doc-1' }, 'revision-2')

    expect(result?.revision.id).toBe('revision-2')
    expect(result?.comparison?.id).toBe('revision-1')
    expect(prismaMock.richTextRevision.findFirst).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: {
          docId: 'doc-1',
          OR: [
            { createdAt: { lt: selected.createdAt } },
            { createdAt: selected.createdAt, id: { lt: selected.id } },
          ],
        },
      }),
    )
  })
})
