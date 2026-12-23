import { hasFullOwnerReadAccess } from '../lib/owner-read-access'
import { defineTool, makeOk, z } from '../mcp.tool-wrapper'
import { searchFilesSchema } from '@agencyos/validation'
import { searchFiles } from '../../file-intelligence/search.service'

const inputSchema = searchFilesSchema

type Input = z.infer<typeof inputSchema>

export const searchFilesTool = defineTool<Input, Awaited<ReturnType<typeof searchFiles>>>({
  name: 'search_files',
  description:
    "Full-text search across extracted file content. Returns matching attachments with snippet, score, status, and a manifest preview. Indexes both English-stemmed and language-agnostic tokens — handles English ('running' matches 'run') AND non-English content. Filters: accountId, projectId, mimeType, date range. Use this BEFORE assuming you've read everything an account has — there may be relevant docs you haven't fetched.",
  inputSchema,
  handler: async (input, ctx) => {
    const result = await searchFiles({
      query: input.query,
      userId: ctx.userId,
      role: ctx.role,
      accountId: input.accountId,
      projectId: input.projectId,
      mimeType: input.mimeType,
      dateFrom: input.dateFrom ? new Date(input.dateFrom) : undefined,
      dateTo: input.dateTo ? new Date(input.dateTo) : undefined,
      limit: input.limit,
      agentSafe: !hasFullOwnerReadAccess(ctx),
    })
    return makeOk(result)
  },
})
