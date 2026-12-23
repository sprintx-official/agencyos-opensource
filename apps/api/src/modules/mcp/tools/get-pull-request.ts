import { githubRequest } from '../../github/github-api.client'
import { redactRepositorySecrets } from '../../github/repository-output-policy'
import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { accessibleGitHubMapping, mappingToken } from './github-tool-helpers'

const inputSchema = z.object({
  mappingId: z.string().uuid(),
  number: z.number().int().positive(),
})
type Input = z.infer<typeof inputSchema>

export const getPullRequestTool = defineTool<Input, Record<string, unknown>>({
  name: 'get_pull_request',
  description:
    'Get live pull-request metadata for a mapped repository without file patches, diffs, or source.',
  inputSchema,
  handler: async (input, ctx) => {
    const mapping = await accessibleGitHubMapping(input.mappingId, ctx)
    if (!mapping) return makeError('not_found', 'Repository not found or no access')
    if (mapping.status !== 'ACTIVE') {
      return makeOk({ repository: mapping.fullName, status: mapping.status })
    }
    const token = await mappingToken(mapping)
    const pull = await githubRequest<Record<string, unknown>>(
      `/repos/${mapping.fullName}/pulls/${input.number}`,
      { token },
    )
    const head = pull.head as Record<string, unknown>
    const base = pull.base as Record<string, unknown>
    const user = pull.user as Record<string, unknown>
    return makeOk({
      repository: mapping.fullName,
      number: pull.number,
      title: pull.title,
      state: pull.state,
      draft: pull.draft,
      author: user?.login,
      body: redactRepositorySecrets(String(pull.body ?? '')).slice(0, 4000),
      head: { ref: head?.ref, sha: head?.sha },
      base: { ref: base?.ref, sha: base?.sha },
      mergeable: pull.mergeable,
      changedFiles: pull.changed_files,
      additions: pull.additions,
      deletions: pull.deletions,
      htmlUrl: pull.html_url,
      createdAt: pull.created_at,
      updatedAt: pull.updated_at,
      closedAt: pull.closed_at,
      mergedAt: pull.merged_at,
      mergeCommitSha: pull.merge_commit_sha,
    })
  },
})
