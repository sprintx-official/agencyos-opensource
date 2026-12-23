import { prisma } from '../../shared/lib/prisma'
import type { ListViewConfig } from '@agencyos/types'

export async function getPreference(
  userId: string,
  viewKey: string,
): Promise<ListViewConfig | null> {
  const row = await prisma.userViewPreference.findUnique({
    where: { userId_viewKey: { userId, viewKey } },
    select: { config: true },
  })
  return row ? (row.config as unknown as ListViewConfig) : null
}

export async function upsertPreference(
  userId: string,
  viewKey: string,
  config: ListViewConfig,
): Promise<ListViewConfig> {
  const row = await prisma.userViewPreference.upsert({
    where: { userId_viewKey: { userId, viewKey } },
    update: { config: config as unknown as object },
    create: { userId, viewKey, config: config as unknown as object },
    select: { config: true },
  })
  return row.config as unknown as ListViewConfig
}
