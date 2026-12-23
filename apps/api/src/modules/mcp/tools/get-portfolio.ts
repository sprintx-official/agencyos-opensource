import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { getPublishedPortfolioEvidence } from '../../portfolio/portfolio-evidence.service'
import { canSeeFinance } from '../lib/finance-visibility'

const inputSchema = z.object({
  portfolioId: z.string().uuid(),
  chunk: z.number().int().min(1).default(1),
})

type Input = z.infer<typeof inputSchema>

export const getPortfolioTool = defineTool<
  Input,
  Exclude<Awaited<ReturnType<typeof getPublishedPortfolioEvidence>>, null>
>({
  name: 'get_portfolio',
  description:
    'Read a published portfolio case study as canonical text, including verified claims, taxonomy, Account/Project context, and its designer-produced case-study attachment. Fetch every chunk when full evidence is needed.',
  inputSchema,
  handler: async (input, ctx) => {
    if (!canSeeFinance(ctx)) {
      return makeError('access_denied', 'Portfolio evidence unavailable')
    }
    const result = await getPublishedPortfolioEvidence(input.portfolioId, input.chunk)
    if (!result) return makeError('not_found', 'Published portfolio entry not found')
    if (result.outOfRange) {
      return makeError('chunk_out_of_range', `Chunk ${input.chunk} > ${result.totalChunks}`)
    }
    return makeOk(result)
  },
})
