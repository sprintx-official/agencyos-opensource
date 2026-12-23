import { z } from 'zod'

export const FORWARD_MESSAGE_MAX_TARGETS = 20

export const forwardMessageSchema = z.object({
  sourceMessageId: z.string().uuid(),
  targetConversationIds: z.array(z.string().uuid()).min(1).max(FORWARD_MESSAGE_MAX_TARGETS),
})
