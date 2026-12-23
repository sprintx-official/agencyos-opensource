import type { Prisma } from '@prisma/client'
import { prisma } from './prisma'

interface GeographyBucket {
  key: string
  label: string
  count: number
}

export interface GeographicDistribution {
  buckets: GeographyBucket[]
  totalLeads: number
}

const TOP_N = 7

export async function computeGeographicDistribution(
  where: Prisma.AccountWhereInput,
): Promise<GeographicDistribution> {
  const accounts = await prisma.account.findMany({
    where,
    select: { country: true },
  })

  const totalLeads = accounts.length
  const counts = new Map<string, number>()
  let untagged = 0

  for (const a of accounts) {
    const raw = a.country?.trim()
    if (!raw) {
      untagged += 1
      continue
    }
    counts.set(raw, (counts.get(raw) ?? 0) + 1)
  }

  const sorted = Array.from(counts.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)

  const top = sorted.slice(0, TOP_N)
  const tail = sorted.slice(TOP_N)
  const otherCount = untagged + tail.reduce((sum, r) => sum + r.count, 0)

  const buckets: GeographyBucket[] = top.map((r) => ({
    key: r.label.toUpperCase(),
    label: r.label,
    count: r.count,
  }))

  if (otherCount > 0) {
    buckets.push({ key: 'OTHER', label: 'Other', count: otherCount })
  }

  return { buckets, totalLeads }
}
