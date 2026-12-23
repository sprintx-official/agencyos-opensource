import { hasFullOwnerReadAccess } from '../lib/owner-read-access'
import { isProjectWorkspace } from '../lib/project-workspace-access'
import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { searchMessagesSchema } from '@agencyos/validation'
import { searchMessages } from '../../search/search-messages.service'

const inputSchema = searchMessagesSchema
type Input = z.infer<typeof inputSchema>

export const searchMessagesTool = defineTool<Input, Awaited<ReturnType<typeof searchMessages>>>({
  name: 'search_messages',
  description:
    "Full-text search across message bodies — client-facing IMPORTED chats (Upwork/email) and internal PROJECT_CHAT discussions; team channels and direct messages are searched only on personal owner connections, and only those you belong to. Builders and team leads only search internal project chats and cannot filter by accountId. Returns matching messages with sender, conversation context, and a snippet. Use this when the user asks 'what did we say about X' or 'who mentioned Y'. Filters: accountId, projectId, conversationId, date range. Honest pagination (hasMore + totalCount).",
  inputSchema,
  annotations: { readOnlyHint: true },
  handler: async (input, ctx) => {
    const workspace = isProjectWorkspace(ctx)
    if (workspace && input.accountId) {
      return makeError('access_denied', 'Search by projectId or conversationId only')
    }
    const result = await searchMessages({
      query: input.query,
      userId: ctx.userId,
      role: ctx.role,
      accountId: input.accountId,
      projectId: input.projectId,
      conversationId: input.conversationId,
      dateFrom: input.dateFrom ? new Date(input.dateFrom) : undefined,
      dateTo: input.dateTo ? new Date(input.dateTo) : undefined,
      limit: input.limit,
      agentSafe: !hasFullOwnerReadAccess(ctx),
      conversationTypes: workspace
        ? ['PROJECT_CHAT']
        : hasFullOwnerReadAccess(ctx)
          ? ['IMPORTED', 'PROJECT_CHAT', 'CHANNEL', 'DIRECT']
          : ['IMPORTED', 'PROJECT_CHAT'],
    })
    return makeOk(result)
  },
})
