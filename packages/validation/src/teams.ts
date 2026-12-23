import { z } from 'zod'

export const teamsDestinationSchema = z
  .object({
    accountId: z.uuid().optional(),
    projectId: z.uuid().optional(),
  })
  .refine((value) => Number(!!value.accountId) + Number(!!value.projectId) === 1, {
    message: 'Choose one account or project',
  })
export const teamsLinkSchema = teamsDestinationSchema.extend({
  chatId: z.string().min(1).max(500),
})
export const teamsPageSchema = z.object({
  page: z.coerce.number().int().min(1).max(10000).default(1),
})
export const teamsDiscoverSchema = z.object({
  cursor: z.string().max(12000).optional(),
})
