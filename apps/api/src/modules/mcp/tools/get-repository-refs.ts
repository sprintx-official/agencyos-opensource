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
  kind: z.enum(['branches', 'tags', 'commits']),
  query: z.string().max(100).optional(),
  cursor: z.string().optional(),
  limit: z.number().int().min(1).max(50).default(20),
})
type Input = z.infer<typeof inputSchema>

export const getRepositoryRefsTool = defineTool<Input, Record<string, unknown>>({
  name: 'get_repository_refs',
  description:
    'List live branch, tag, or commit metadata for a mapped repository. Never returns source.',
  inputSchema,
  handler: async (input, ctx) => {
    const mapping = await accessibleGitHubMapping(input.mappingId, ctx)
    if (!mapping) return makeError('not_found', 'Repository not found or no access')
    if (mapping.status !== 'ACTIVE') {
      return makeOk({ repository: mapping.fullName, status: mapping.status, items: [] })
    }
    const page = pageFromCursor(input.cursor)
    if (!page) return makeError('invalid_cursor', 'Invalid cursor')
    const token = await mappingToken(mapping)
    const endpoint =
      input.kind === 'commits'
        ? `/repos/${mapping.fullName}/commits`
        : `/repos/${mapping.fullName}/${input.kind}`
    const rows = await githubRequest<Array<Record<string, unknown>>>(
      `${endpoint}?per_page=${input.limit}&page=${page}`,
      { token },
    )
    const query = input.query?.toLowerCase()
    const items = rows
      .map((row) => safeRef(input.kind, row))
      .filter((row) => !query || JSON.stringify(row).toLowerCase().includes(query))
    return makeOk({
      repository: mapping.fullName,
      kind: input.kind,
      items,
      hasMore: rows.length === input.limit,
      nextCursor: cursorForPage(page, rows.length === input.limit),
    })
  },
})

function safeRef(kind: Input['kind'], row: Record<string, unknown>) {
  if (kind === 'commits') {
    const commit = (row.commit ?? {}) as Record<string, unknown>
    return {
      sha: row.sha,
      message: (commit.message as string | undefined)?.slice(0, 500),
      url: row.html_url,
    }
  }
  const commit = (row.commit ?? {}) as Record<string, unknown>
  return { name: row.name, sha: commit.sha }
}
