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
  ref: z.string().min(1).max(255).optional(),
  cursor: z.string().optional(),
  limit: z.number().int().min(1).max(50).default(20),
})
type Input = z.infer<typeof inputSchema>

export const getRepositoryCommitsTool = defineTool<Input, Record<string, unknown>>({
  name: 'get_repository_commits',
  description:
    'List live commit metadata and timestamps for a branch, tag, or SHA in a mapped repository. Never returns source or patches.',
  inputSchema,
  handler: async (input, ctx) => {
    const mapping = await accessibleGitHubMapping(input.mappingId, ctx)
    if (!mapping) return makeError('not_found', 'Repository not found or no access')
    if (mapping.status !== 'ACTIVE') {
      return makeOk({ repository: mapping.fullName, status: mapping.status, commits: [] })
    }
    const page = pageFromCursor(input.cursor)
    if (!page) return makeError('invalid_cursor', 'Invalid cursor')
    const ref = input.ref ?? mapping.configuredBranch
    const params = new URLSearchParams({
      sha: ref,
      per_page: String(input.limit),
      page: String(page),
    })
    const token = await mappingToken(mapping)
    const rows = await githubRequest<Array<Record<string, unknown>>>(
      `/repos/${mapping.fullName}/commits?${params}`,
      { token },
    )
    return makeOk({
      repository: mapping.fullName,
      ref,
      commits: rows.map(safeCommit),
      hasMore: rows.length === input.limit,
      nextCursor: cursorForPage(page, rows.length === input.limit),
    })
  },
})

function safeCommit(row: Record<string, unknown>) {
  const commit = record(row.commit)
  const author = record(commit.author)
  const committer = record(commit.committer)
  const githubAuthor = record(row.author)
  const githubCommitter = record(row.committer)
  return {
    sha: row.sha,
    message: String(commit.message ?? '').slice(0, 500),
    author: {
      login: githubAuthor.login,
      name: author.name,
      date: author.date,
    },
    committer: {
      login: githubCommitter.login,
      name: committer.name,
      date: committer.date,
    },
    parents: Array.isArray(row.parents)
      ? row.parents.flatMap((parent) => {
          const sha = record(parent).sha
          return typeof sha === 'string' ? [sha] : []
        })
      : [],
    htmlUrl: row.html_url,
  }
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}
