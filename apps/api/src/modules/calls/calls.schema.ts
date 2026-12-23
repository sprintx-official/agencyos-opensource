import { z } from 'zod'

export const joinHuddleSchema = z.object({
  conversationId: z.string().min(1),
  huddleId: z.string().min(1).optional(),
  kind: z.enum(['audio', 'video']).optional(),
})

export const huddleParamSchema = z.object({
  huddleId: z.string().min(1),
})

export const participantActionSchema = z.object({
  huddleId: z.string().min(1),
  userId: z.string().min(1),
})

export const ringMemberSchema = z.object({
  userId: z.string().min(1),
})
