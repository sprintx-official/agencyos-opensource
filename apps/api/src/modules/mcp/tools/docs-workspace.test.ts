import { beforeEach, describe, expect, it, vi } from 'vitest'

const prisma = vi.hoisted(() => ({
  account: { findFirst: vi.fn() },
  project: { findFirst: vi.fn() },
  deliverable: { findFirst: vi.fn() },
  doc: { count: vi.fn(), findMany: vi.fn() },
}))
const docs = vi.hoisted(() => ({ createDoc: vi.fn(), canAccessDoc: vi.fn() }))
const search = vi.hoisted(() => ({ searchDocs: vi.fn() }))

vi.mock('../../../shared/lib/prisma', () => ({ prisma }))
vi.mock('../../docs/docs.service', () => docs)
vi.mock('../../docs/docs.access.service', () => ({ canAccessDoc: docs.canAccessDoc }))
vi.mock('../../search/search-docs.service', () => search)
vi.mock('../../../shared/lib/activity', () => ({ logActivity: vi.fn() }))
vi.mock('../mcp.audit', () => ({ writeAuditLog: vi.fn() }))

import { getDocsTool } from './get-docs'
import { searchDocsTool } from './search-docs'
import { createDocTool } from './create-doc'

const accountId = '00000000-0000-4000-8000-000000000051'
const projectId = '00000000-0000-4000-8000-000000000052'
const deliverableId = '00000000-0000-4000-8000-000000000053'

function ctx(role: string) {
  return { patId: 'pat-1', userId: 'user-1', role, scopes: ['bd:read'] }
}

function errorCode(result: unknown): string | undefined {
  return (result as { error?: { code: string } }).error?.code
}

beforeEach(() => {
  vi.clearAllMocks()
  prisma.doc.count.mockResolvedValue(0)
  prisma.doc.findMany.mockResolvedValue([])
  search.searchDocs.mockResolvedValue({ items: [], totalCount: 0, hasMore: false })
  docs.createDoc.mockResolvedValue({
    id: 'doc-1',
    title: 'Notes',
    createdAt: new Date('2026-11-24T00:00:00.000Z'),
  })
})

describe.each(['BUILDER', 'TEAM_LEAD'])('doc tools %s rules', (role) => {
  it('get_docs refuses accountId', async () => {
    const result = await getDocsTool.run({ accountId }, ctx(role))
    expect(errorCode(result)).toBe('access_denied')
    expect(prisma.account.findFirst).not.toHaveBeenCalled()
  })

  it('get_docs by projectId checks project membership', async () => {
    prisma.project.findFirst.mockResolvedValue({ id: projectId, name: 'P', accountId })
    const result = await getDocsTool.run({ projectId }, ctx(role))
    expect(result.ok).toBe(true)
    expect(prisma.project.findFirst.mock.calls[0][0].where).toEqual(
      expect.objectContaining({ id: projectId, members: { some: { userId: 'user-1' } } }),
    )
  })

  it('get_docs by deliverableId checks project membership', async () => {
    prisma.deliverable.findFirst.mockResolvedValue({ id: deliverableId, name: 'D', projectId })
    const result = await getDocsTool.run({ deliverableId }, ctx(role))
    expect(result.ok).toBe(true)
    expect(prisma.deliverable.findFirst.mock.calls[0][0].where.project).toEqual(
      expect.objectContaining({ members: { some: { userId: 'user-1' } } }),
    )
  })

  it('search_docs refuses accountId', async () => {
    const result = await searchDocsTool.run({ query: 'spec', accountId }, ctx(role))
    expect(errorCode(result)).toBe('access_denied')
    expect(search.searchDocs).not.toHaveBeenCalled()
  })

  it('create_doc refuses accountId', async () => {
    const result = await createDocTool.run({ title: 'Notes', accountId }, ctx(role))
    expect(errorCode(result)).toBe('access_denied')
    expect(docs.createDoc).not.toHaveBeenCalled()
  })

  it('create_doc refuses a project they are not a member of', async () => {
    prisma.project.findFirst.mockResolvedValue(null)
    const result = await createDocTool.run({ title: 'Notes', projectId }, ctx(role))
    expect(errorCode(result)).toBe('access_denied')
    expect(docs.createDoc).not.toHaveBeenCalled()
  })

  it('create_doc refuses a deliverable on a project they are not in', async () => {
    prisma.deliverable.findFirst.mockResolvedValue(null)
    const result = await createDocTool.run({ title: 'Notes', deliverableId }, ctx(role))
    expect(errorCode(result)).toBe('access_denied')
    expect(docs.createDoc).not.toHaveBeenCalled()
  })

  it('create_doc on a member project succeeds', async () => {
    prisma.project.findFirst.mockResolvedValue({ id: projectId })
    const result = await createDocTool.run({ title: 'Notes', projectId }, ctx(role))
    expect(result.ok).toBe(true)
    expect(docs.createDoc).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({ projectId, accountId: null }),
    )
    expect(prisma.project.findFirst.mock.calls[0][0].where).toEqual(
      expect.objectContaining({ id: projectId, members: { some: { userId: 'user-1' } } }),
    )
  })
})

describe('doc tools other roles', () => {
  it('BD create_doc links to an account they can access', async () => {
    prisma.account.findFirst.mockResolvedValue({ id: accountId })
    const result = await createDocTool.run({ title: 'Notes', accountId }, ctx('BD'))
    expect(result.ok).toBe(true)
    expect(docs.createDoc).toHaveBeenCalledWith('user-1', expect.objectContaining({ accountId }))
    expect(prisma.account.findFirst.mock.calls[0][0].where).toEqual(
      expect.objectContaining({
        id: accountId,
        OR: [{ createdById: 'user-1' }, { assignments: { some: { userId: 'user-1' } } }],
      }),
    )
  })

  it.each(['BD', 'BD_INTERN'])(
    '%s create_doc refuses an account they cannot access',
    async (role) => {
      prisma.account.findFirst.mockResolvedValue(null)
      const result = await createDocTool.run({ title: 'Notes', accountId }, ctx(role))
      expect(errorCode(result)).toBe('access_denied')
      expect(docs.createDoc).not.toHaveBeenCalled()
    },
  )

  it('BD create_doc refuses a project outside their scope', async () => {
    prisma.project.findFirst.mockResolvedValue(null)
    const result = await createDocTool.run({ title: 'Notes', projectId }, ctx('BD'))
    expect(errorCode(result)).toBe('access_denied')
    expect(docs.createDoc).not.toHaveBeenCalled()
  })

  it('BD create_doc refuses a deliverable outside their scope', async () => {
    prisma.deliverable.findFirst.mockResolvedValue(null)
    const result = await createDocTool.run({ title: 'Notes', deliverableId }, ctx('BD'))
    expect(errorCode(result)).toBe('access_denied')
    expect(docs.createDoc).not.toHaveBeenCalled()
  })

  it('OWNER create_doc skips the link check', async () => {
    const result = await createDocTool.run({ title: 'Notes', accountId, projectId }, ctx('OWNER'))
    expect(result.ok).toBe(true)
    expect(prisma.account.findFirst).not.toHaveBeenCalled()
    expect(prisma.project.findFirst).not.toHaveBeenCalled()
  })
})
