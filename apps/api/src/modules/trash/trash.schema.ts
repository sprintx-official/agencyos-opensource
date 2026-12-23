import { z } from 'zod'

const entityTypeSchema = z.enum([
  'account',
  'project',
  'deliverable',
  'task',
  'doc',
  'meeting',
  'conversation',
])

export type TrashEntityType = z.infer<typeof entityTypeSchema>

export const trashParamsSchema = z.object({
  entityType: entityTypeSchema,
  id: z.string().uuid(),
})
