import { defineTool, makeOk, z } from '../mcp.tool-wrapper'
import { searchDocsSchema } from '@agencyos/validation'
import { searchDocs } from '../../search/search-docs.service'
import { denyAccountScope } from '../lib/project-workspace-access'

const inputSchema = searchDocsSchema
type Input = z.infer<typeof inputSchema>

export const searchDocsTool = defineTool<Input, Awaited<ReturnType<typeof searchDocs>>>({
  name: 'search_docs',
  description:
    "Full-text search across internal docs (Tiptap-rich notes, briefs, SOPs). Indexes the doc title and the plain-text rendering of the body — not the raw Tiptap JSON. Returns matching docs with title, snippet, and account/project linkage. Filters: accountId, projectId, date range (updatedAt). Honest pagination. Use when the user asks 'what docs do we have on X' or wants to find a written note.",
  inputSchema,
  handler: async (input, ctx) => {
    const denied = denyAccountScope(ctx, input.accountId)
    if (denied) return denied
    const result = await searchDocs({
      query: input.query,
      userId: ctx.userId,
      role: ctx.role,
      accountId: input.accountId,
      projectId: input.projectId,
      dateFrom: input.dateFrom ? new Date(input.dateFrom) : undefined,
      dateTo: input.dateTo ? new Date(input.dateTo) : undefined,
      limit: input.limit,
    })
    return makeOk(result)
  },
})
