import { Prisma } from '@prisma/client'
import { describe, expect, it, vi } from 'vitest'
import { bumpUpdatedSeqWhere } from './seq'

describe('bumpUpdatedSeqWhere', () => {
  it('reserves one seq block per conversation and stamps the matched rows from it', () => {
    const $executeRaw = vi.fn(() => 'query')
    expect(
      bumpUpdatedSeqWhere({ $executeRaw } as never, Prisma.sql`m."accountId" = ${'acc-1'}`),
    ).toBe('query')
    const sql = ($executeRaw.mock.calls[0] as unknown[])[0] as Prisma.Sql
    expect(sql.values).toEqual(['acc-1'])
    expect(sql.sql).toContain('UPDATE "conversations" c SET "msgSeq" = c."msgSeq" + t.n')
    expect(sql.sql).toContain('UPDATE "messages" m SET "updatedSeq" = b.base + t.rn')
  })
})
