import { beforeEach, describe, expect, it, vi } from 'vitest'

type Mock = ReturnType<typeof vi.fn>

const state = vi.hoisted(() => ({ models: new Map<string, Record<string, Mock>>() }))
const docAccess = vi.hoisted(() => ({ filterAccessibleDocIds: vi.fn() }))

vi.mock('../../../shared/lib/prisma', () => {
  const defaults: Record<string, unknown> = { count: 0, findMany: [], groupBy: [], findFirst: null }
  const model = (name: string) => {
    if (!state.models.has(name)) state.models.set(name, {})
    const methods = state.models.get(name)!
    return new Proxy(methods, {
      get(target, method: string) {
        if (!target[method]) target[method] = vi.fn().mockResolvedValue(defaults[method] ?? null)
        return target[method]
      },
    })
  }
  return { prisma: new Proxy({}, { get: (_target, name: string) => model(name) }) }
})
vi.mock('../../docs/docs.access.service', () => docAccess)
vi.mock('../mcp.audit', () => ({ writeAuditLog: vi.fn() }))

import { prisma } from '../../../shared/lib/prisma'
import { getProjectSummaryTool } from './get-project-summary'
import { getDeliverableSummaryTool } from './get-deliverable-summary'
import { getAccountSummaryTool } from './get-account-summary'

const db = prisma as unknown as Record<string, Record<string, Mock>>
const projectId = '00000000-0000-4000-8000-000000000071'
const accountId = '00000000-0000-4000-8000-000000000072'
const deliverableId = '00000000-0000-4000-8000-000000000073'
const now = new Date('2026-11-25T00:00:00.000Z')

function ctx(role: string) {
  return { patId: 'pat-1', userId: 'user-1', role, scopes: ['bd:read'] }
}

function docRow(id: string) {
  return { id, title: `Doc ${id}`, content: 'body', isPinned: false, updatedAt: now }
}

function deliverableRow() {
  return {
    id: deliverableId,
    projectId,
    name: 'Build',
    status: 'IN_PROGRESS',
    realDeadline: now,
    internalDeadline: null,
    completedAt: null,
    project: { name: 'Project' },
  }
}

type Data = Record<string, { totalCount: number; items: Record<string, unknown>[] }>

function data(result: unknown): Data {
  return (result as { data: Data }).data
}

beforeEach(() => {
  state.models.clear()
  docAccess.filterAccessibleDocIds.mockReset()
  docAccess.filterAccessibleDocIds.mockResolvedValue(new Set(['doc-a']))
  db.doc.findMany.mockImplementation(
    async (args: { select?: unknown; where: { id?: { in: string[] } } }) =>
      args.select ? [{ id: 'doc-a' }, { id: 'doc-b' }] : (args.where.id?.in ?? []).map(docRow),
  )
  db.project.findFirst.mockResolvedValue({
    id: projectId,
    accountId,
    name: 'Project',
    status: 'IN_PROGRESS',
    createdAt: now,
    updatedAt: now,
    account: { id: accountId, name: 'Client' },
    members: [],
  })
  db.deliverable.findMany.mockResolvedValue([deliverableRow()])
  db.deliverable.findFirst.mockResolvedValue({
    ...deliverableRow(),
    description: null,
    orderType: 'FIXED',
    budgetHours: null,
    createdAt: now,
    updatedAt: now,
    project: {
      id: projectId,
      name: 'Project',
      status: 'IN_PROGRESS',
      account: { id: accountId, name: 'Client' },
    },
  })
  db.account.findFirst.mockResolvedValue({
    id: accountId,
    name: 'Client',
    email: null,
    phone: null,
    status: 'ACTIVE',
    direction: null,
    country: null,
    source: null,
    notes: null,
    links: [],
    salesChannel: null,
    salesChannelId: null,
    estimatedValue: null,
    lastContactDate: null,
    nextStep: null,
    nextStepDueAt: null,
    platforms: [],
    createdAt: now,
    updatedAt: now,
  })
})

describe('summary docs follow doc access', () => {
  it('project summary lists only docs the caller can open', async () => {
    const result = await getProjectSummaryTool.run({ projectId }, ctx('BD'))
    expect(result.ok).toBe(true)
    expect(docAccess.filterAccessibleDocIds).toHaveBeenCalledWith(
      'user-1',
      ['doc-a', 'doc-b'],
      'BD',
    )
    expect(data(result).docs.totalCount).toBe(1)
    expect(data(result).docs.items.map((d) => d.id)).toEqual(['doc-a'])
  })

  it('deliverable summary lists only docs the caller can open', async () => {
    const result = await getDeliverableSummaryTool.run({ deliverableId }, ctx('BD_INTERN'))
    expect(result.ok).toBe(true)
    expect(data(result).docs.totalCount).toBe(1)
    expect(data(result).docs.items.map((d) => d.id)).toEqual(['doc-a'])
  })

  it('account summary lists only docs the caller can open', async () => {
    const result = await getAccountSummaryTool.run({ accountId }, ctx('BD'))
    expect(result.ok).toBe(true)
    expect(data(result).docs.totalCount).toBe(1)
    expect(data(result).docs.items.map((d) => d.id)).toEqual(['doc-a'])
  })

  it('skips the second doc query when nothing is accessible', async () => {
    docAccess.filterAccessibleDocIds.mockResolvedValue(new Set())
    const result = await getProjectSummaryTool.run({ projectId }, ctx('BD'))
    expect(data(result).docs).toEqual(expect.objectContaining({ totalCount: 0, items: [] }))
    expect(db.doc.findMany).toHaveBeenCalledTimes(1)
  })
})

describe('summary deliverable dueDate follows finance visibility', () => {
  it.each([
    ['BD', true],
    ['BD_MANAGER', true],
    ['BD_INTERN', false],
  ])('project summary for %s includes dueDate: %s', async (role, visible) => {
    const result = await getProjectSummaryTool.run({ projectId }, ctx(role))
    const deliverable = data(result).deliverables.items[0]
    expect('dueDate' in deliverable).toBe(visible)
  })

  it.each([
    ['BD', true],
    ['BD_INTERN', false],
  ])('account summary for %s includes dueDate: %s', async (role, visible) => {
    const result = await getAccountSummaryTool.run({ accountId }, ctx(role))
    const deliverable = data(result).deliverables.items[0]
    expect('dueDate' in deliverable).toBe(visible)
  })

  it('a token that redacts finance hides dueDate even for BD', async () => {
    const result = await getProjectSummaryTool.run(
      { projectId },
      { ...ctx('BD'), scopes: ['bd:read', 'bd:redact-finance'] },
    )
    expect('dueDate' in data(result).deliverables.items[0]).toBe(false)
  })
})
