import { z } from 'zod'

export const addTaskTagSchema = z.object({
  tagId: z.string(),
})
