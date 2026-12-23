import { githubRequest } from '../../github/github-api.client'
import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import {
  accessibleGitHubMapping,
  cursorForPage,
  mappingToken,
  pageFromCursor,
} from './github-tool-helpers'

const inputSchema = z.object({
  mappingId: z.string().uuid(),
  state: z.enum(['open', 'closed', 'all']).default('open'),
  base: z.string().min(1).max(255).optional(),
  head: z.string().min(1).max(255).optional(),
  cursor: z.string().optional(),
  limit: z.number().int().min(1).max(50).default(20),
})
type Input = z.infer<typeof inputSchema>

export const listPullRequestsTool = defineTool<Input, Record<string, unknown>>({
  name: 'list_pull_requests',
  description:
    'List live pull-request metadata and merge timestamps for a mapped repository. Never returns patches, diffs, or source.',
  inputSchema,
  handler: async (input, ctx) => {
    const mapping = await accessibleGitHubMapping(input.mappingId, ctx)
    if (!mapping) return makeError('not_found', 'Repository not found or no access')
    if (mapping.status !== 'ACTIVE') {
      return makeOk({ repository: mapping.fullName, status: mapping.status, pullRequests: [] })
    }
    const page = pageFromCursor(input.cursor)
    if (!page) return makeError('invalid_cursor', 'Invalid cursor')
    const params = new URLSearchParams({
      state: input.state,
    })
    if (input.base) params.set('base', input.base)
    if (input.head) params.set('head', input.head)
    params.set('sort', 'updated')
    params.set('direction', 'desc')
    params.set('per_page', String(input.limit))
    params.set('page', String(page))
    const token = await mappingToken(mapping)
    const rows = await githubRequest<Array<Record<string, unknown>>>(
      `/repos/${mapping.fullName}/pulls?${params}`,
      { token },
    )
    return makeOk({
      repository: mapping.fullName,
      pullRequests: rows.map(safePullRequest),
      hasMore: rows.length === input.limit,
      nextCursor: cursorForPage(page, rows.length === input.limit),
    })
  },
})

function safePullRequest(row: Record<string, unknown>) {
  const user = record(row.user)
  const head = record(row.head)
  const base = record(row.base)
  return {
    number: row.number,
    title: row.title,
    state: row.state,
    draft: row.draft,
    author: user.login,
    head: { ref: head.ref, sha: head.sha },
    base: { ref: base.ref, sha: base.sha },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    closedAt: row.closed_at,
    mergedAt: row.merged_at,
    mergeCommitSha: row.merge_commit_sha,
    htmlUrl: row.html_url,
  }
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}
