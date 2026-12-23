import { prisma } from '../../shared/lib/prisma'

export const MAX_DEPTH = 3
const MAX_TREE_WALK = 10

export async function getDocDepth(docId: string): Promise<number> {
  const rows = await prisma.$queryRaw<{ depth: number }[]>`
    WITH RECURSIVE ancestors AS (
      SELECT id, "parentId", 1 AS depth FROM "docs" WHERE id = ${docId}
      UNION ALL
      SELECT d.id, d."parentId", a.depth + 1
      FROM "docs" d
      INNER JOIN ancestors a ON d.id = a."parentId"
      WHERE a.depth < ${MAX_TREE_WALK}
    )
    SELECT MAX(depth) AS depth FROM ancestors
  `
  return Number(rows[0]?.depth ?? 1)
}

export async function getDocBreadcrumbs(docId: string) {
  // depth 0 = the doc itself, higher = further ancestor; DESC gives root-first order
  const rows = await prisma.$queryRaw<{ id: string; title: string }[]>`
    WITH RECURSIVE ancestors AS (
      SELECT id, "parentId", title, 0 AS depth FROM "docs" WHERE id = ${docId}
      UNION ALL
      SELECT d.id, d."parentId", d.title, a.depth + 1
      FROM "docs" d
      INNER JOIN ancestors a ON d.id = a."parentId"
      WHERE a.depth < ${MAX_TREE_WALK}
    )
    SELECT id, title FROM ancestors ORDER BY depth DESC
  `
  return rows.map((r: { id: string; title: string }) => ({ id: r.id, title: r.title }))
}
