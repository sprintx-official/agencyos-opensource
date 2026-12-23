import { Prisma, type PrismaClient } from '@prisma/client'

// Row-locked UPDATE … RETURNING keeps values gap-free; call inside the same transaction as the write it stamps.
export async function nextSeq(
  tx: Prisma.TransactionClient,
  conversationId: string,
): Promise<bigint> {
  const rows = await tx.$queryRaw<{ msgSeq: bigint }[]>`
    UPDATE "conversations" SET "msgSeq" = "msgSeq" + 1
    WHERE "id" = ${conversationId}
    RETURNING "msgSeq"
  `
  if (!rows[0]) throw new Error(`conversation ${conversationId} not found for seq`)
  return rows[0].msgSeq
}

export async function bumpUpdatedSeq(
  tx: Prisma.TransactionClient,
  conversationId: string,
  messageId: string,
): Promise<bigint> {
  const seq = await nextSeq(tx, conversationId)
  await tx.message.update({ where: { id: messageId }, data: { updatedSeq: seq } })
  return seq
}

export function bumpUpdatedSeqWhere(
  client: { $executeRaw: PrismaClient['$executeRaw'] },
  where: Prisma.Sql,
): Prisma.PrismaPromise<number> {
  return client.$executeRaw(Prisma.sql`
    WITH targets AS (
      SELECT m.id, m."conversationId",
             ROW_NUMBER() OVER (PARTITION BY m."conversationId" ORDER BY m."serverSeq", m.id) AS rn,
             COUNT(*) OVER (PARTITION BY m."conversationId") AS n
      FROM "messages" m WHERE ${where}
    ), blocks AS (
      UPDATE "conversations" c SET "msgSeq" = c."msgSeq" + t.n
      FROM (SELECT DISTINCT "conversationId", n FROM targets) t
      WHERE c.id = t."conversationId"
      RETURNING c.id, c."msgSeq" - t.n AS base
    )
    UPDATE "messages" m SET "updatedSeq" = b.base + t.rn
    FROM targets t JOIN blocks b ON b.id = t."conversationId"
    WHERE m.id = t.id
  `)
}
