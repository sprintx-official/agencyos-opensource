import { AGENCY_NAME } from '../../../shared/lib/agency'
import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { searchPublishedPortfolio } from '../../portfolio/portfolio-evidence.service'
import { canSeeFinance } from '../lib/finance-visibility'

const inputSchema = z.object({
  query: z.string().trim().max(200).default(''),
  limit: z.number().int().min(1).max(50).default(20),
})

type Input = z.infer<typeof inputSchema>

export const searchPortfolioTool = defineTool<
  Input,
  Awaited<ReturnType<typeof searchPublishedPortfolio>>
>({
  name: 'search_portfolio',
  description: `Search only published ${AGENCY_NAME} portfolio evidence by client-safe title, story text, services, technologies, industry, and taxonomy. Use this to find relevant proof for proposals, pitches, and client questions. upworkPortfolioProjectId is the Upwork portfolio project id (attachable as a proposal highlight on the personal freelancer account).`,
  inputSchema,
  handler: async (input, ctx) => {
    if (!canSeeFinance(ctx)) {
      return makeError('access_denied', 'Portfolio evidence unavailable')
    }
    return makeOk(await searchPublishedPortfolio(input))
  },
})
