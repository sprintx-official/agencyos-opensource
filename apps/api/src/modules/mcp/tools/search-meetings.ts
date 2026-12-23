import { defineTool, makeOk, z } from '../mcp.tool-wrapper'
import { searchMeetingsSchema } from '@agencyos/validation'
import { searchMeetings } from '../../search/search-meetings.service'

const inputSchema = searchMeetingsSchema
type Input = z.infer<typeof inputSchema>

export const searchMeetingsTool = defineTool<Input, Awaited<ReturnType<typeof searchMeetings>>>({
  name: 'search_meetings',
  description:
    'Full-text search across meeting transcripts AND keyOutcomes (the editorial summary written by a teammate). Returns matching meetings with title, time, type, and a snippet. keyOutcomes are usually higher signal than raw transcripts — both are indexed and either can match. Filters: accountId, projectId, date range. Honest pagination (hasMore + totalCount).',
  inputSchema,
  handler: async (input, ctx) => {
    const result = await searchMeetings({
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
