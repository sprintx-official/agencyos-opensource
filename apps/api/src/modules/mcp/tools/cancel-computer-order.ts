import { defineTool, makeError, makeOk, z } from '../mcp.tool-wrapper'
import { canUseComputerTools } from '../lib/computer-access'
import { cancelOrder, toOrderView } from '../../computer-orders/computer-orders.service'

const inputSchema = z.object({ orderId: z.string().uuid() })

type Input = z.infer<typeof inputSchema>

export const cancelComputerOrderTool = defineTool<Input, { orderId: string; status: 'cancelled' }>({
  name: 'cancel_computer_order',
  description:
    "Cancel an order sent with send_to_my_computer before the user's computer picks it up. Once Claude Code has started (status working) it cannot be stopped from here; tell the user to stop it on the computer.",
  inputSchema,
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  handler: async (input, ctx) => {
    if (!canUseComputerTools(ctx)) {
      return makeError(
        'access_denied',
        'Computer orders are only available on personal connections',
      )
    }
    const outcome = await cancelOrder(ctx.userId, input.orderId)
    if (outcome.cancelled) return makeOk({ orderId: input.orderId, status: 'cancelled' })
    if (!outcome.order) return makeError('not_found', 'Order not found')
    const status = toOrderView(outcome.order).status
    return makeError('invalid_input', `Order is already ${status} and can no longer be cancelled`, {
      status,
    })
  },
})
