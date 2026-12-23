import { z } from 'zod'

export const updateConversationSettingsSchema = z
  .object({
    recordHuddlesByDefault: z.boolean(),
  })
  .strict()

export type UpdateConversationSettingsInput = z.infer<typeof updateConversationSettingsSchema>
