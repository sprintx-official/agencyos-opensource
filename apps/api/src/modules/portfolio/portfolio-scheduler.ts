import { prisma } from '../../shared/lib/prisma'
import { assertPortfolioPublishable, portfolioInclude } from './portfolio.service'
import { requestWebsiteRebuild } from '../../shared/lib/website-rebuild'

interface SchedulerDatabase {
  portfolioEntry: {
    findMany(args: unknown): Promise<
      Array<{
        id: string
        updatedById: string
        title: string
        summary: string
        challenge: string
        solution: string
        outcomes: string
        terms: Array<{ term: { kind: string } }>
        assets: Array<{ role: string }>
      }>
    >
    updateMany(args: unknown): Promise<{ count: number }>
  }
}

export async function publishScheduledPortfolioEntries(
  now = new Date(),
  database: SchedulerDatabase = prisma,
) {
  const due = await database.portfolioEntry.findMany({
    where: { status: 'SCHEDULED', scheduledAt: { lte: now } },
    include: portfolioInclude,
  })
  let published = 0
  let rejected = 0
  for (const entry of due) {
    try {
      assertPortfolioPublishable(entry)
    } catch {
      rejected += 1
      continue
    }
    const result = await database.portfolioEntry.updateMany({
      where: { id: entry.id, status: 'SCHEDULED', scheduledAt: { lte: now } },
      data: {
        status: 'PUBLISHED',
        publishedAt: now,
        publishedById: entry.updatedById,
        scheduledAt: null,
      },
    })
    published += result.count
  }
  // Scheduled entries go live without anyone touching the API, so the static
  // site would otherwise stay stale until the next unrelated deploy.
  if (published > 0) {
    requestWebsiteRebuild('portfolio:scheduled-publish')
  }
  return { published, rejected }
}
