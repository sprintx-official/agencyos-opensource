import { listAllRequests } from '../../leaves/leaves.admin.service'
import { defineHrTool } from '../lib/hr-access'
import { companyDate, isRealDate } from '../lib/hr-dates'
import { makeError, makeOk, z } from '../mcp.tool-wrapper'

const PAGE_SIZE = 100

const inputSchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']).optional(),
  type: z.enum(['SICK', 'CASUAL', 'ANNUAL', 'OTHER']).optional(),
  userId: z.string().uuid().optional(),
  from: companyDate.optional(),
  to: companyDate.optional(),
  page: z.number().int().min(1).default(1),
})

type Input = z.infer<typeof inputSchema>
type LeaveRequest = Awaited<ReturnType<typeof listAllRequests>>[number]

type Output = {
  items: LeaveRequest[]
  totalCount: number
  page: number
  hasMore: boolean
  nextPage: number | null
}

export const getLeaveRequestsTool = defineHrTool<Input, Output>({
  name: 'get_leave_requests',
  description: `Leave requests across the company, newest first, ${PAGE_SIZE} per page. Filter by status (PENDING, APPROVED, REJECTED, CANCELLED), type (SICK, CASUAL, ANNUAL, OTHER), userId, and from/to (YYYY-MM-DD; a request matches when its dates overlap the range). Each item has the person, type, kind (full, half or short), dates, total days, unpaid flag, status, stage (AWAITING_MANAGER or AWAITING_HR while pending), reason, and the manager and HR decisions with notes. Page with page/nextPage. OWNER and HR only.`,
  inputSchema,
  handler: async (input) => {
    for (const date of [input.from, input.to]) {
      if (date && !isRealDate(date)) return makeError('invalid_input', 'Dates must be real dates')
    }
    const all = await listAllRequests({
      status: input.status,
      type: input.type,
      userId: input.userId,
      from: input.from,
      to: input.to,
    })
    const start = (input.page - 1) * PAGE_SIZE
    const hasMore = start + PAGE_SIZE < all.length
    return makeOk({
      items: all.slice(start, start + PAGE_SIZE),
      totalCount: all.length,
      page: input.page,
      hasMore,
      nextPage: hasMore ? input.page + 1 : null,
    })
  },
})
