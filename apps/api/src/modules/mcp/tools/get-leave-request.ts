import { getLeaveDetails } from '../../leaves/leave-history'
import { LeaveError } from '../../leaves/leaves.service'
import { defineHrTool } from '../lib/hr-access'
import { makeError, makeOk, z } from '../mcp.tool-wrapper'

const inputSchema = z.object({
  requestId: z.string().uuid(),
})

type Input = z.infer<typeof inputSchema>

export const getLeaveRequestTool = defineHrTool<Input, Awaited<ReturnType<typeof getLeaveDetails>>>(
  {
    name: 'get_leave_request',
    description:
      'One leave request with its full history: who applied, endorsed, approved, rejected, revoked, cancelled or edited it, when, and which fields changed. Use the requestId from get_leave_requests. OWNER and HR only.',
    inputSchema,
    handler: async (input) => {
      try {
        return makeOk(await getLeaveDetails(input.requestId))
      } catch (err) {
        if (err instanceof LeaveError && err.code === 'NOT_FOUND') {
          return makeError('not_found', 'Leave request not found')
        }
        throw err
      }
    },
  },
)
