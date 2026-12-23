import { prisma } from '../../shared/lib/prisma'

const RECONCILE_SQL = `
  UPDATE "accounts" a
  SET "lastActivityAt" = c.computed
  FROM (
    SELECT
      acc."id" AS id,
      GREATEST(
        acc."updatedAt",
        COALESCE(
          (
            SELECT MAX(m."sentAt")
            FROM "messages" m
            JOIN "conversations" conv ON conv."id" = m."conversationId"
            WHERE conv."accountId" = acc."id"
          ),
          acc."updatedAt"
        ),
        COALESCE((SELECT MAX(t."updatedAt") FROM "tasks" t WHERE t."accountId" = acc."id"), acc."updatedAt"),
        COALESCE((SELECT MAX(mt."updatedAt") FROM "meetings" mt WHERE mt."accountId" = acc."id"), acc."updatedAt"),
        COALESCE((SELECT MAX(o."updatedAt") FROM "opportunities" o WHERE o."accountId" = acc."id"), acc."updatedAt"),
        COALESCE((SELECT MAX(d."updatedAt") FROM "docs" d WHERE d."accountId" = acc."id"), acc."updatedAt")
      ) AS computed
    FROM "accounts" acc
    WHERE acc."deletedAt" IS NULL
  ) c
  WHERE a."id" = c.id AND a."lastActivityAt" < c.computed
`

export async function reconcileAccountActivity(): Promise<{ updated: number }> {
  const updated = await prisma.$executeRawUnsafe(RECONCILE_SQL)
  return { updated }
}
