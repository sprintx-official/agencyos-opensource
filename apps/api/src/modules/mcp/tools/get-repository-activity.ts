import { prisma } from '../../../shared/lib/prisma'
import { githubRequest } from '../../github/github-api.client'
import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { accessibleGitHubMapping, mappingToken } from './github-tool-helpers'

const inputSchema = z.object({
  mappingId: z.string().uuid(),
  ref: z.string().min(1).max(255),
})
type Input = z.infer<typeof inputSchema>

export const getRepositoryActivityTool = defineTool<Input, Record<string, unknown>>({
  name: 'get_repository_activity',
  description:
    'Get the latest push event recorded by AgencyOS for a branch in a mapped repository. Returns metadata only.',
  inputSchema,
  handler: async (input, ctx) => {
    const mapping = await accessibleGitHubMapping(input.mappingId, ctx)
    if (!mapping) return makeError('not_found', 'Repository not found or no access')
    if (mapping.status !== 'ACTIVE') {
      return makeOk({ repository: mapping.fullName, status: mapping.status, activity: null })
    }
    const ref = input.ref.startsWith('refs/heads/') ? input.ref : `refs/heads/${input.ref}`
    const branchName = ref.slice('refs/heads/'.length)
    const token = await mappingToken(mapping)
    const branch = await githubRequest<{ commit?: { sha?: string } }>(
      `/repos/${mapping.fullName}/branches/${encodeURIComponent(branchName)}`,
      { token },
    )
    const headSha = branch.commit?.sha
    if (!headSha || !/^[0-9a-f]{40}$/i.test(headSha)) {
      return makeOk({ repository: mapping.fullName, ref, activity: null })
    }
    const activity = await prisma.githubRepositoryActivity.findFirst({
      where: { githubRepositoryId: mapping.githubRepositoryId, ref, afterSha: headSha },
      orderBy: [{ pushedAt: 'desc' }, { deliveryId: 'desc' }],
      select: {
        ref: true,
        beforeSha: true,
        afterSha: true,
        pusherLogin: true,
        pushedAt: true,
      },
    })
    return makeOk({
      repository: mapping.fullName,
      ref,
      activity: activity
        ? {
            recordedPushAt: activity.pushedAt.toISOString(),
            beforeSha: activity.beforeSha,
            afterSha: activity.afterSha,
            pusher: activity.pusherLogin,
            source: 'webhook',
          }
        : null,
    })
  },
})
