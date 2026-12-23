import { prisma } from '../../../shared/lib/prisma'
import { projectRoleWhereClause } from '../../projects/projects.service'
import { createInstallationToken } from '../../github/github-api.client'
import type { ToolContext } from '../mcp.tool-wrapper'

export async function accessibleGitHubMapping(mappingId: string, ctx: ToolContext) {
  if (ctx.role === 'CLIENT' || process.env.GITHUB_INTEGRATION_ENABLED !== 'true') return null
  return prisma.projectRepository.findFirst({
    where: {
      id: mappingId,
      project: {
        deletedAt: null,
        ...projectRoleWhereClause(ctx.userId, ctx.role),
      },
    },
  })
}

export async function mappingToken(mapping: {
  githubInstallationId: string
  githubRepositoryId: string
}) {
  return (await createInstallationToken(mapping.githubInstallationId, mapping.githubRepositoryId))
    .token
}

export function pageFromCursor(cursor?: string): number | null {
  if (!cursor) return 1
  const page = Number(Buffer.from(cursor, 'base64url').toString('utf8'))
  return Number.isInteger(page) && page > 0 ? page : null
}

export function cursorForPage(page: number, hasMore: boolean): string | null {
  return hasMore ? Buffer.from(String(page + 1)).toString('base64url') : null
}
