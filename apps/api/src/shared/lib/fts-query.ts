import { Prisma } from '@prisma/client'
import { prisma } from './prisma'

export interface FtsVectorPair {
  english: Prisma.Sql
  simple: Prisma.Sql
}

export function clampLimit(limit: number | undefined, def = 20, max = 100): number {
  return Math.min(Math.max(limit ?? def, 1), max)
}

export function ftsMatchClause(vectors: FtsVectorPair[], query: string): Prisma.Sql {
  const clauses = vectors.map(
    (v) =>
      Prisma.sql`(${v.english} @@ plainto_tsquery('english', ${query}) OR ${v.simple} @@ plainto_tsquery('simple', ${query}))`,
  )
  return Prisma.sql`(${Prisma.join(clauses, ' OR ')})`
}

export function ftsRankExpr(vectors: FtsVectorPair[], query: string): Prisma.Sql {
  const ranks = vectors.flatMap((v) => [
    Prisma.sql`ts_rank(${v.english}, plainto_tsquery('english', ${query}))`,
    Prisma.sql`ts_rank(${v.simple}, plainto_tsquery('simple', ${query}))`,
  ])
  return Prisma.sql`GREATEST(${Prisma.join(ranks, ', ')})`
}

export function ftsHeadlineConfig(primaryEnglishVector: Prisma.Sql, query: string): Prisma.Sql {
  return Prisma.sql`CASE
    WHEN ${primaryEnglishVector} @@ plainto_tsquery('english', ${query}) THEN 'english'
    ELSE 'simple'
  END`
}

export function ftsHeadlineExpr(config: Prisma.Sql, text: Prisma.Sql, query: string): Prisma.Sql {
  return Prisma.sql`ts_headline(
    ${config}::regconfig,
    ${text},
    plainto_tsquery(${config}::regconfig, ${query}),
    'MaxWords=20,MinWords=5,ShortWord=3,HighlightAll=false,StartSel=,StopSel='
  )`
}

export async function runFtsQuery<Row extends { totalCount: bigint }>(
  sql: Prisma.Sql,
  limit: number,
): Promise<{ items: Row[]; totalCount: number; hasMore: boolean }> {
  const rows = (await prisma.$queryRaw(sql)) as Row[]
  const hasMore = rows.length > limit
  const items = rows.slice(0, limit)
  const totalCount = Number(rows[0]?.totalCount ?? 0n)
  return { items, totalCount, hasMore }
}
