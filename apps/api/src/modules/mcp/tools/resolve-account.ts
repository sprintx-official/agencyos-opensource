import { defineTool, makeOk, z } from '../mcp.tool-wrapper'
import { searchForResolve, type ResolveAccountMatch } from '../../accounts/accounts.service'
import { agencyOsEntityUrl } from '../lib/app-url'

const inputSchema = z.object({
  query: z.string().min(1, 'query required'),
  limit: z.number().int().min(1).max(20).default(5),
})

type Input = z.infer<typeof inputSchema>
type Output = {
  matches: Array<ResolveAccountMatch & { appUrl: string }>
  suggestions?: string[]
}

export const resolveAccountTool = defineTool<Input, Output>({
  name: 'resolve_account',
  description:
    'Resolve a free-text query, AgencyOS URL, or Upwork client URL to one or more account IDs. Use this first when the user mentions an account by name. Returns up to `limit` matches; if exactly one match, the AI should proceed with that account. This tool never silently truncates results — it returns at most `limit` matches and you should ask the user if multiple come back.',
  inputSchema,
  handler: async (input, ctx) => {
    const matches = await searchForResolve({
      query: input.query,
      userId: ctx.userId,
      role: ctx.role,
      limit: input.limit,
    })
    if (matches.length === 0) {
      return makeOk({ matches: [], suggestions: [] as string[] })
    }
    return makeOk({
      matches: matches.map((match) => ({
        ...match,
        appUrl: agencyOsEntityUrl({ type: 'account', id: match.id }),
      })),
    })
  },
})
