import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { prisma } from '../lib/prisma'
import { validateSenderCanReference } from '../../modules/project-chat/project-chat.references'

let userId: string
let docId: string

beforeAll(async () => {
  const u = await prisma.user.create({
    data: {
      email: `socket-ref-${Date.now()}@t.local`,
      firstName: 'S',
      lastName: 'R',
      role: 'BUILDER',
      passwordHash: 'x',
    },
  })
  userId = u.id
  const d = await prisma.doc.create({
    data: { title: 'X', content: '', createdById: userId, lastEditedById: userId },
  })
  docId = d.id
})

afterAll(async () => {
  await prisma.doc.delete({ where: { id: docId } })
  await prisma.user.delete({ where: { id: userId } })
  await prisma.$disconnect()
})

describe('socket handler validation contract', () => {
  it('validates references before message creation', async () => {
    const r = await validateSenderCanReference(userId, 'BUILDER', [{ type: 'doc', id: docId }])
    expect(r.ok).toBe(true)
  })
})
