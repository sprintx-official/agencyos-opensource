import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { prisma } from '../../shared/lib/prisma'
import { parseDeliverableFilters, conditionToWhere } from './deliverables-list.filters'
import { listAllDeliverables } from './deliverables-list.service'
import { requireId, requireIds } from '../../shared/lib/test-cleanup-guard'

describe('parseDeliverableFilters', () => {
  it('returns [] for absent / malformed input', () => {
    expect(parseDeliverableFilters(undefined)).toEqual([])
    expect(parseDeliverableFilters('')).toEqual([])
    expect(parseDeliverableFilters('not-base64-$$$')).toEqual([])
    expect(parseDeliverableFilters(Buffer.from('{"bad":true}').toString('base64'))).toEqual([])
  })

  it('decodes a valid base64url condition list', () => {
    const conditions = [{ id: 'a', field: 'status', op: 'is_any_of', value: ['COMPLETED'] }]
    const encoded = Buffer.from(JSON.stringify(conditions)).toString('base64')
    expect(parseDeliverableFilters(encoded)).toEqual(conditions)
  })
})

describe('conditionToWhere', () => {
  const ctx = { currentUserId: 'u1', includeFinancials: true }
  it('translates status is_any_of', () => {
    expect(
      conditionToWhere({ id: 'a', field: 'status', op: 'is_any_of', value: ['COMPLETED'] }, ctx),
    ).toEqual({
      status: { in: ['COMPLETED'] },
    })
  })
  it('translates assignee is_empty / me', () => {
    expect(conditionToWhere({ id: 'a', field: 'assignee', op: 'is_empty' }, ctx)).toEqual({
      assignedToId: null,
    })
    expect(conditionToWhere({ id: 'a', field: 'assignee', op: 'is', value: ['me'] }, ctx)).toEqual({
      assignedToId: 'u1',
    })
  })
  it('translates isOverdue is_true', () => {
    const w = conditionToWhere({ id: 'a', field: 'isOverdue', op: 'is_true' }, ctx) as any
    expect(w.AND[1]).toEqual({ status: { notIn: ['COMPLETED', 'CANCELLED'] } })
    expect(w.AND[0].internalDeadline.lt).toBeInstanceOf(Date)
  })
  it('translates orderAcceptedOn date operators', () => {
    expect(conditionToWhere({ id: 'a', field: 'orderAcceptedOn', op: 'is_empty' }, ctx)).toEqual({
      orderAcceptedOn: null,
    })
    const before = conditionToWhere(
      { id: 'a', field: 'orderAcceptedOn', op: 'before', value: '2026-06-01' },
      ctx,
    ) as any
    expect(before.orderAcceptedOn.lt).toBeInstanceOf(Date)
  })
  it('translates salesChannel is_not', () => {
    expect(
      conditionToWhere({ id: 'a', field: 'salesChannel', op: 'is_not', value: ['c1', 'c2'] }, ctx),
    ).toEqual({ salesChannelId: { notIn: ['c1', 'c2'] } })
  })
  it('returns null for incomplete conditions', () => {
    expect(
      conditionToWhere({ id: 'a', field: 'status', op: 'is_any_of', value: [] }, ctx),
    ).toBeNull()
    expect(
      conditionToWhere({ id: 'a', field: 'budget', op: 'between', value: { from: 1 } }, ctx),
    ).toBeNull()
  })
})

describe('listAllDeliverables', () => {
  let ownerId: string
  let bdId: string
  let builderId: string
  let accountId: string
  let otherAccountId: string
  let projectId: string
  let otherProjectId: string
  let deliverableId: string
  let taskId: string

  beforeAll(async () => {
    const owner = await prisma.user.create({
      data: {
        email: `dlv-owner-${Date.now()}@t.local`,
        firstName: 'O',
        lastName: 'W',
        role: 'OWNER',
        passwordHash: 'x',
      },
    })
    const bd = await prisma.user.create({
      data: {
        email: `dlv-bd-${Date.now()}@t.local`,
        firstName: 'B',
        lastName: 'D',
        role: 'BD',
        passwordHash: 'x',
      },
    })
    ownerId = owner.id
    bdId = bd.id
    const builder = await prisma.user.create({
      data: {
        email: `dlv-builder-${Date.now()}@t.local`,
        firstName: 'B',
        lastName: 'U',
        role: 'BUILDER',
        passwordHash: 'x',
      },
    })
    builderId = builder.id
    const account = await prisma.account.create({ data: { name: 'DlvAcct', createdById: bdId } })
    accountId = account.id
    const otherAccount = await prisma.account.create({
      data: { name: 'OtherAcct', createdById: ownerId },
    })
    otherAccountId = otherAccount.id
    const project = await prisma.project.create({
      data: { name: 'DlvProj', accountId, createdById: bdId },
    })
    projectId = project.id
    const other = await prisma.project.create({
      data: { name: 'OtherProj', accountId: otherAccountId, createdById: ownerId },
    })
    otherProjectId = other.id
    await prisma.projectMember.create({
      data: { projectId, userId: builderId, role: 'LEAD_BUILDER', assignedById: bdId },
    })
    await prisma.deliverable.createMany({
      data: [
        { projectId, name: 'D1', status: 'IN_PROGRESS', order: 0 },
        { projectId, name: 'D2', status: 'COMPLETED', order: 1 },
        { projectId, name: 'D-deleted', status: 'IN_PROGRESS', order: 2, deletedAt: new Date() },
        { projectId, name: 'D-mine', status: 'IN_PROGRESS', order: 3, assignedToId: builderId },
        { projectId: otherProjectId, name: 'D-other', status: 'PENDING', order: 0 },
      ],
    })
    const deliverable = await prisma.deliverable.findFirstOrThrow({
      where: { projectId, name: 'D1' },
    })
    deliverableId = deliverable.id
    const task = await prisma.task.create({
      data: {
        title: 'Tracked deliverable task',
        assignedToId: ownerId,
        assignedById: ownerId,
        projectId,
        deliverableId,
      },
    })
    taskId = task.id
    await prisma.timeEntry.createMany({
      data: [
        { taskId, userId: ownerId, hours: 1.25, date: new Date('2026-08-18') },
        { taskId, userId: ownerId, hours: 0.5, date: new Date('2026-08-19') },
        { deliverableId, userId: ownerId, hours: 9, date: new Date('2026-08-20') },
      ],
    })
  })

  afterAll(async () => {
    await prisma.projectMember.deleteMany({ where: { userId: requireId(builderId) } })
    await prisma.timeEntry.deleteMany({
      where: { OR: [{ taskId: requireId(taskId) }, { deliverableId: requireId(deliverableId) }] },
    })
    await prisma.task.deleteMany({ where: { id: requireId(taskId) } })
    await prisma.deliverable.deleteMany({
      where: { projectId: { in: requireIds(projectId, otherProjectId) } },
    })
    await prisma.project.deleteMany({
      where: { id: { in: requireIds(projectId, otherProjectId) } },
    })
    await prisma.account.deleteMany({
      where: { id: { in: requireIds(accountId, otherAccountId) } },
    })
    await prisma.user.deleteMany({ where: { id: { in: requireIds(ownerId, bdId, builderId) } } })
  })

  it('returns non-deleted deliverables for OWNER across all projects', async () => {
    const { data, total } = await listAllDeliverables({
      userId: ownerId,
      role: 'OWNER',
      page: 1,
      limit: 50,
    })
    const names = data.map((d: { name: string }) => d.name)
    expect(names).toContain('D1')
    expect(names).toContain('D2')
    expect(names).toContain('D-other')
    expect(names).not.toContain('D-deleted')
    expect(total).toBeGreaterThanOrEqual(3)
    const d1 = data.find((d: { name: string }) => d.name === 'D1')
    expect(d1!.account).toEqual({ id: accountId, name: 'DlvAcct' })
    expect(d1!.project).toEqual({ id: projectId, name: 'DlvProj' })
  })

  it('scopes BD to projects they can see', async () => {
    const { data } = await listAllDeliverables({ userId: bdId, role: 'BD', page: 1, limit: 50 })
    const names = data.map((d: { name: string }) => d.name)
    expect(names).toContain('D1')
    expect(names).not.toContain('D-other')
  })

  it('scopes BUILDER to projects they are a member of', async () => {
    const { data } = await listAllDeliverables({
      userId: builderId,
      role: 'BUILDER',
      page: 1,
      limit: 50,
    })
    const names = data.map((d: { name: string }) => d.name)
    expect(names).toContain('D1')
    expect(names).not.toContain('D-other')
    expect(names).not.toContain('D-deleted')
  })

  it('narrows a BUILDER to their own deliverables with the assignee condition', async () => {
    const { data } = await listAllDeliverables({
      userId: builderId,
      role: 'BUILDER',
      page: 1,
      limit: 50,
      conditions: [{ id: 'a', field: 'assignee', op: 'is', value: ['me'] }],
    })
    expect(data.map((d: { name: string }) => d.name)).toEqual(['D-mine'])
  })

  it('returns only task-linked tracked hours as budget used', async () => {
    const { data } = await listAllDeliverables({
      userId: ownerId,
      role: 'OWNER',
      page: 1,
      limit: 50,
    })

    const deliverable = data.find((row: { id: string }) => row.id === deliverableId)
    expect(deliverable!.trackedTaskHours).toBe(1.75)
  })

  it('filters by status condition', async () => {
    const { data } = await listAllDeliverables({
      userId: ownerId,
      role: 'OWNER',
      page: 1,
      limit: 50,
      conditions: [{ id: 'a', field: 'status', op: 'is_any_of', value: ['COMPLETED'] }],
    })
    expect(data.every((d: any) => d.status === 'COMPLETED')).toBe(true)
    expect(data.map((d: { name: string }) => d.name)).toContain('D2')
  })

  it('paginates', async () => {
    const page1 = await listAllDeliverables({ userId: ownerId, role: 'OWNER', page: 1, limit: 1 })
    expect(page1.data).toHaveLength(1)
    expect(page1.total).toBeGreaterThanOrEqual(3)
  })
})
