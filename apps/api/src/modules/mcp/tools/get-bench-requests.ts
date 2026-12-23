import { listBenchRequests } from '../../work-status/work-status-bench-list.service'
import { defineHrTool } from '../lib/hr-access'
import { companyDate, isRealDate } from '../lib/hr-dates'
import { makeError, makeOk, z } from '../mcp.tool-wrapper'

const inputSchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']).optional(),
  userId: z.string().uuid().optional(),
  from: companyDate.optional(),
  to: companyDate.optional(),
  limit: z.number().int().min(1).max(500).default(100),
})

type Input = z.infer<typeof inputSchema>

export const getBenchRequestsTool = defineHrTool<
  Input,
  Awaited<ReturnType<typeof listBenchRequests>> & { hasMore: boolean }
>({
  name: 'get_bench_requests',
  description:
    'Bench requests across the company (idle time people declared), newest date first: person, date, hours, reason (NO_ASSIGNED_WORK, WAITING_FOR_FEEDBACK, BLOCKED, TRAINING, INTERNAL_SUPPORT, OTHER), note, status (PENDING, APPROVED, REJECTED, CANCELLED) and the review. Filter by status, userId and from/to (YYYY-MM-DD). OWNER and HR only.',
  inputSchema,
  handler: async (input) => {
    for (const date of [input.from, input.to]) {
      if (date && !isRealDate(date)) return makeError('invalid_input', 'Dates must be real dates')
    }
    const result = await listBenchRequests(input)
    return makeOk({ ...result, hasMore: result.totalCount > result.items.length })
  },
})
