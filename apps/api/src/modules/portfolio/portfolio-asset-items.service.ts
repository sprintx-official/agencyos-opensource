import { randomBytes } from 'node:crypto'
import { DeleteObjectCommand } from '@aws-sdk/client-s3'
import { prisma } from '../../shared/lib/prisma'
import { logger } from '../../shared/lib/logger'
import { R2_BUCKET, s3 } from '../../shared/lib/storage'
import { requestWebsiteRebuild } from '../../shared/lib/website-rebuild'
import { PortfolioServiceError } from './portfolio.service'

interface AssetRow {
  id: string
  portfolioId: string
  role: string
  position: number
  attachmentId: string
  attachment?: { storageKey: string }
}

interface AssetItemTx {
  portfolioAsset: {
    findMany(args: unknown): Promise<AssetRow[]>
    update(args: unknown): Promise<unknown>
    delete(args: unknown): Promise<unknown>
  }
  attachment: { delete(args: unknown): Promise<unknown> }
}

export interface AssetItemDependencies {
  database: AssetItemTx & {
    portfolioEntry: {
      findUnique(args: unknown): Promise<{ id: string; status: string } | null>
      update(args: unknown): Promise<{ shareToken: string }>
    }
    portfolioAsset: AssetItemTx['portfolioAsset'] & {
      findFirst(args: unknown): Promise<AssetRow | null>
    }
    $transaction<T>(operation: (tx: AssetItemTx) => Promise<T>): Promise<T>
  }
  removeObject(storageKey: string): Promise<void>
  rebuild(reason: string): void
}

const defaultDependencies: AssetItemDependencies = {
  database: prisma as unknown as AssetItemDependencies['database'],
  removeObject: async (storageKey) => {
    await s3.send(new DeleteObjectCommand({ Bucket: R2_BUCKET, Key: storageKey }))
  },
  rebuild: requestWebsiteRebuild,
}

async function findEntry(id: string, deps: AssetItemDependencies) {
  const entry = await deps.database.portfolioEntry.findUnique({
    where: { id },
    select: { id: true, status: true },
  })
  if (!entry) throw new PortfolioServiceError('NOT_FOUND', 'Portfolio entry not found')
  return entry
}

async function findAsset(portfolioId: string, assetId: string, deps: AssetItemDependencies) {
  const asset = await deps.database.portfolioAsset.findFirst({
    where: { id: assetId, portfolioId },
    include: { attachment: { select: { storageKey: true } } },
  })
  if (!asset) throw new PortfolioServiceError('NOT_FOUND', 'Portfolio asset not found')
  return asset
}

function rebuildIfPublished(status: string, reason: string, deps: AssetItemDependencies) {
  if (status === 'PUBLISHED') deps.rebuild(reason)
}

export async function updatePortfolioAssetAlt(
  portfolioId: string,
  assetId: string,
  altText: string,
  deps: AssetItemDependencies = defaultDependencies,
) {
  const entry = await findEntry(portfolioId, deps)
  await findAsset(portfolioId, assetId, deps)
  const updated = await deps.database.portfolioAsset.update({
    where: { id: assetId },
    data: { altText },
  })
  rebuildIfPublished(entry.status, `portfolio:asset-alt:${portfolioId}`, deps)
  return updated
}

export async function deletePortfolioAsset(
  portfolioId: string,
  assetId: string,
  deps: AssetItemDependencies = defaultDependencies,
) {
  const entry = await findEntry(portfolioId, deps)
  const asset = await findAsset(portfolioId, assetId, deps)
  await deps.database.$transaction(async (tx) => {
    await tx.portfolioAsset.delete({ where: { id: assetId } })
    await tx.attachment.delete({ where: { id: asset.attachmentId } })
  })
  if (asset.attachment?.storageKey) {
    await deps.removeObject(asset.attachment.storageKey).catch((error) => {
      logger.warn({ err: error, assetId }, 'portfolio asset object cleanup failed')
    })
  }
  rebuildIfPublished(entry.status, `portfolio:asset-delete:${portfolioId}`, deps)
  return { id: assetId }
}

export async function reorderPortfolioGallery(
  portfolioId: string,
  assetIds: string[],
  deps: AssetItemDependencies = defaultDependencies,
) {
  const entry = await findEntry(portfolioId, deps)
  await deps.database.$transaction(async (tx) => {
    const gallery = await tx.portfolioAsset.findMany({
      where: { portfolioId, role: 'GALLERY' },
      select: { id: true },
    })
    const current = new Set(gallery.map(({ id }) => id))
    if (current.size !== assetIds.length || assetIds.some((id) => !current.has(id))) {
      throw new PortfolioServiceError(
        'VALIDATION',
        'Reorder must list every gallery image exactly once',
      )
    }
    for (const [index, id] of assetIds.entries()) {
      await tx.portfolioAsset.update({ where: { id }, data: { position: -1 - index } })
    }
    for (const [index, id] of assetIds.entries()) {
      await tx.portfolioAsset.update({ where: { id }, data: { position: index } })
    }
  })
  rebuildIfPublished(entry.status, `portfolio:gallery-reorder:${portfolioId}`, deps)
  return { updated: assetIds.length }
}

export async function rotatePortfolioShareToken(
  portfolioId: string,
  deps: AssetItemDependencies = defaultDependencies,
) {
  const entry = await findEntry(portfolioId, deps)
  const updated = await deps.database.portfolioEntry.update({
    where: { id: portfolioId },
    data: { shareToken: randomBytes(16).toString('hex') },
    select: { shareToken: true },
  })
  rebuildIfPublished(entry.status, `portfolio:share-token:${portfolioId}`, deps)
  return { shareToken: updated.shareToken }
}
