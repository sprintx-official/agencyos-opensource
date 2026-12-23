import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import type { Prisma } from '@prisma/client'
import { prisma, prismaHard } from '../../shared/lib/prisma'
import { nextSeq } from './seq'

describe('nextSeq', () => {
  let convoId: string
  beforeAll(async () => {
    const c = await prisma.conversation.create({ data: { type: 'CHANNEL' } })
    convoId = c.id
  })
  afterAll(async () => {
    await prismaHard.conversation.delete({ where: { id: convoId } })
  })

  it('returns strictly increasing, gap-free values per conversation', async () => {
    const a = await prisma.$transaction((tx: Prisma.TransactionClient) => nextSeq(tx, convoId))
    const b = await prisma.$transaction((tx: Prisma.TransactionClient) => nextSeq(tx, convoId))
    expect(b).toBe(a + 1n)
  })

  it('assigns unique, gap-free values under concurrent transactions (no duplicates)', async () => {
    const results = await Promise.all(
      Array.from({ length: 50 }, () =>
        prisma.$transaction((tx: Prisma.TransactionClient) => nextSeq(tx, convoId), {
          maxWait: 30000,
          timeout: 30000,
        }),
      ),
    )
    const nums = results.map(Number).sort((a, b) => a - b)
    expect(new Set(nums).size).toBe(nums.length)
    expect(nums[nums.length - 1] - nums[0]).toBe(nums.length - 1)
  }, 30000)
})
