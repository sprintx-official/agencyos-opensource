import { githubRequest } from '../../github/github-api.client'
import { redactRepositorySecrets } from '../../github/repository-output-policy'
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
  labels: z.array(z.string().max(100)).max(10).default([]),
  query: z.string().max(100).optional(),
  cursor: z.string().optional(),
  limit: z.number().int().min(1).max(50).default(20),
})
type Input = z.infer<typeof inputSchema>

export const getRepositoryIssuesTool = defineTool<Input, Record<string, unknown>>({
  name: 'get_repository_issues',
  description:
    'List live issue metadata for a mapped repository. Bodies are capped and secret-redacted.',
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
    const params = new URLSearchParams({
      state: input.state,
      per_page: String(input.limit),
      page: String(page),
    })
    if (input.labels.length) params.set('labels', input.labels.join(','))
    const rows = await githubRequest<Array<Record<string, unknown>>>(
      `/repos/${mapping.fullName}/issues?${params}`,
      { token },
    )
    const query = input.query?.toLowerCase()
    const issues = rows
      .filter((row) => !row.pull_request)
      .map((row) => ({
        number: row.number,
        title: row.title,
        state: row.state,
        body: redactRepositorySecrets(String(row.body ?? '')).slice(0, 4000),
        labels: Array.isArray(row.labels)
          ? row.labels.map((label) =>
              typeof label === 'string' ? label : (label as Record<string, unknown>).name,
            )
          : [],
        htmlUrl: row.html_url,
        updatedAt: row.updated_at,
      }))
      .filter((row) => !query || JSON.stringify(row).toLowerCase().includes(query))
    return makeOk({
      repository: mapping.fullName,
      items: issues,
      hasMore: rows.length === input.limit,
      nextCursor: cursorForPage(page, rows.length === input.limit),
    })
  },
})
